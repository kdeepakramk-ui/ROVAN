import { PortalSyncPayload } from '@jit-campus/shared';
import { AppError } from '../utils/errors';
import {
  buildSyncPayloadFromPortalPages,
  extractFrameAndLinkUrls,
  extractHiddenInputs,
  extractRedirectTargetFromHtml,
} from './rovanHtmlParser';

export interface RovanLoginResult {
  payload: PortalSyncPayload;
  finalUrl: string;
}

class CookieJar {
  private readonly cookies = new Map<string, string>();

  absorb(headers: Headers): void {
    const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const rawList = typeof getSetCookie === 'function' ? getSetCookie.call(headers) : [];
    const fallback = headers.get('set-cookie');
    const entries = rawList.length > 0 ? rawList : fallback ? [fallback] : [];

    for (const raw of entries) {
      const firstPart = raw.split(';')[0];
      if (!firstPart) continue;
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      if (name) {
        this.cookies.set(name, value);
      }
    }
  }

  toHeader(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
}

export class RovanPortalClient {
  constructor(
    private readonly portalUrl: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  private async fetchWithCookies(
    url: string,
    jar: CookieJar,
    init: RequestInit = {},
    maxRedirects = 6
  ): Promise<{ html: string; finalUrl: string; status: number }> {
    let currentUrl = url;
    let currentInit: RequestInit = { ...init, redirect: 'manual' };

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const headers = new Headers(currentInit.headers);
      const cookieHeader = jar.toHeader();
      if (cookieHeader) {
        headers.set('Cookie', cookieHeader);
      }
      if (!headers.has('User-Agent')) {
        headers.set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) JITCampusSuite/1.0');
      }

      const res = await this.fetchImpl(currentUrl, { ...currentInit, headers });
      jar.absorb(res.headers);

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) break;
        currentUrl = new URL(location, currentUrl).toString();
        currentInit = { method: 'GET', redirect: 'manual' };
        continue;
      }

      const html = await res.text();
      const clientRedirect = extractRedirectTargetFromHtml(html, currentUrl);
      if (clientRedirect && clientRedirect !== currentUrl && !html.includes('name="frmLogin"')) {
        currentUrl = clientRedirect;
        currentInit = { method: 'GET', redirect: 'manual' };
        continue;
      }

      return { html, finalUrl: currentUrl, status: res.status };
    }

    throw new AppError(502, 'PORTAL_REDIRECT_LOOP', 'College portal exceeded redirect limit');
  }

  async authenticateAndFetchProfile(
    rollNumber: string,
    password: string,
    userId: string
  ): Promise<RovanLoginResult> {
    const jar = new CookieJar();

    let loginPage: { html: string; finalUrl: string; status: number };
    try {
      loginPage = await this.fetchWithCookies(this.portalUrl, jar);
    } catch (err) {
      throw new AppError(
        502,
        'PORTAL_UNREACHABLE',
        `Unable to reach ${this.portalUrl}: ${err instanceof Error ? err.message : 'network error'}`
      );
    }

    if (
      loginPage.html.includes('cf-turnstile') ||
      loginPage.html.includes('challenge-platform')
    ) {
      throw new AppError(
        403,
        'PORTAL_CHALLENGE_REQUIRED',
        'College portal requested browser verification. Log in directly in Chrome and click Sync.'
      );
    }

    const hidden = extractHiddenInputs(loginPage.html);
    if ((hidden.captcha_security ?? 'N').toUpperCase() === 'Y') {
      throw new AppError(
        403,
        'PORTAL_CAPTCHA_REQUIRED',
        'College portal has CAPTCHA enabled. Log in directly at jitsriperumbudur.org/studentlogin/ and click Sync.'
      );
    }

    const formBody = new URLSearchParams({
      act: hidden.act ?? '',
      assign_value: hidden.assign_value ?? 'N',
      continue: hidden.continue ?? '/studentlogin/',
      captcha_security: hidden.captcha_security ?? 'N',
      user_name: rollNumber.trim(),
      pass_word: password,
    });

    const postUrl = new URL('?action=process', loginPage.finalUrl).toString();
    const postResult = await this.fetchWithCookies(postUrl, jar, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: new URL(loginPage.finalUrl).origin,
        Referer: loginPage.finalUrl,
      },
      body: formBody.toString(),
    });

    const stillOnLoginForm =
      postResult.html.includes('name="frmLogin"') ||
      postResult.html.includes("name='frmLogin'") ||
      postResult.html.includes('id="pass_word"');

    if (stillOnLoginForm) {
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid Roll No or Password on jitsriperumbudur.org/studentlogin/'
      );
    }

    const collectedPages: string[] = [postResult.html];
    const discovered = extractFrameAndLinkUrls(postResult.html, postResult.finalUrl);
    const urlsToVisit = discovered
      .filter(
        (item) =>
          item.isFrame ||
          /(profile|student|personal|detail|bio|home|dashboard|attendance)/i.test(
            `${item.label} ${item.url}`
          )
      )
      .filter((item) => !/(logout|signout|exit|reset_password)/i.test(item.url))
      .slice(0, 6);

    for (const target of urlsToVisit) {
      try {
        const subPage = await this.fetchWithCookies(target.url, jar);
        if (!subPage.html.includes('name="frmLogin"')) {
          collectedPages.push(subPage.html);
          // If a frame/menu page contains profile/attendance links, follow one level deeper
          const nested = extractFrameAndLinkUrls(subPage.html, subPage.finalUrl)
            .filter((n) =>
              /(profile|student|personal|detail|bio|attendance)/i.test(`${n.label} ${n.url}`)
            )
            .filter((n) => !/(logout|signout|exit|reset_password)/i.test(n.url))
            .slice(0, 3);
          for (const nestedTarget of nested) {
            try {
              const nestedPage = await this.fetchWithCookies(nestedTarget.url, jar);
              if (!nestedPage.html.includes('name="frmLogin"')) {
                collectedPages.push(nestedPage.html);
              }
            } catch {
              // ignore optional nested failure
            }
          }
        }
      } catch {
        // ignore optional sub-page failure
      }
    }

    const payload = buildSyncPayloadFromPortalPages(
      collectedPages,
      rollNumber.trim().toUpperCase(),
      userId,
      postResult.finalUrl
    );

    return {
      payload,
      finalUrl: postResult.finalUrl,
    };
  }
}
