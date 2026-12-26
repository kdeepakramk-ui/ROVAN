import { PortalSyncPayload } from '@jit-campus/shared';
import { AppError } from '../utils/errors';
import {
  buildSyncPayloadFromPortalPages,
  extractHiddenInputs,
  extractRedirectTargetFromHtml,
  parseSelectSemesterOptions,
} from './rovanHtmlParser';

export interface RovanLoginResult {
  payload: PortalSyncPayload;
  finalUrl: string;
  cookies: Array<[string, string]>;
}

class CookieJar {
  private readonly cookies = new Map<string, string>();

  constructor(initialCookies: Array<[string, string]> = []) {
    for (const [k, v] of initialCookies) {
      if (k) this.cookies.set(k, v);
    }
  }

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

  toEntries(): Array<[string, string]> {
    return Array.from(this.cookies.entries());
  }
}

const ROVAN_PORTAL_PATHS = [
  'home.php',
  'personal.php?type=stulogin',
  'personal.php',
  'attendance.php',
  'exam.php?act=viewscreen&1&type=CA',
  'exam.php?act=viewscreen&1&type=ESA',
  'notice_board.php',
  'view_exam_application.php',
  'support.php',
] as const;

export class RovanPortalClient {
  private readonly expectedHost: string;

  constructor(
    private readonly portalUrl: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {
    this.expectedHost = new URL(portalUrl).hostname.toLowerCase();
  }

  private assertSamePortalHost(candidateUrl: string): void {
    const targetHost = new URL(candidateUrl).hostname.toLowerCase();
    const rootDomain = this.expectedHost.replace(/^www\./, '');
    if (targetHost !== this.expectedHost && !targetHost.endsWith(`.${rootDomain}`)) {
      throw new AppError(
        502,
        'PORTAL_UNTRUSTED_REDIRECT',
        `Blocked redirect to unexpected external host: ${targetHost}`
      );
    }
  }

  private async fetchWithCookies(
    url: string,
    jar: CookieJar,
    init: RequestInit = {},
    maxRedirects = 6
  ): Promise<{ html: string; finalUrl: string; status: number }> {
    let currentUrl = url;
    let currentInit: RequestInit = { ...init, redirect: 'manual' };

    for (let hop = 0; hop <= maxRedirects; hop++) {
      this.assertSamePortalHost(currentUrl);
      const headers = new Headers(currentInit.headers);
      const cookieHeader = jar.toHeader();
      if (cookieHeader) {
        headers.set('Cookie', cookieHeader);
      }
      if (!headers.has('User-Agent')) {
        headers.set(
          'User-Agent',
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
        );
      }
      if (!headers.has('Accept')) {
        headers.set(
          'Accept',
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
        );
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

  private async fetchPortalPagesWithJar(
    jar: CookieJar,
    rollNumber: string,
    userId: string,
    initialPages: string[] = [],
    initialFinalUrl: string = this.portalUrl
  ): Promise<RovanLoginResult> {
    const portalBaseUrl = new URL('./', this.portalUrl).toString();
    const collectedPages: string[] = [...initialPages];
    let profileSourceUrl = initialFinalUrl;

    for (const relPath of ROVAN_PORTAL_PATHS) {
      const targetUrl = new URL(relPath, portalBaseUrl).toString();
      try {
        const subPage = await this.fetchWithCookies(targetUrl, jar);
        const redirectedToLogin =
          subPage.finalUrl.includes('login.php') ||
          subPage.html.includes('name="frmLogin"') ||
          subPage.html.includes('id="pass_word"');

        if (relPath === 'personal.php' && (redirectedToLogin || subPage.status >= 400)) {
          throw new AppError(
            401,
            'PORTAL_SESSION_FAILED',
            'JIT ROVAN portal session expired or inactive. Re-authenticate in Settings to sync.'
          );
        }

        if (!redirectedToLogin && subPage.status < 400) {
          collectedPages.push(subPage.html);
          if (relPath === 'personal.php') {
            profileSourceUrl = subPage.finalUrl;
          }

          // If exam.php (CIA/SEA) has multiple semester <option> values that were NOT pre-rendered
          // as #show_int_<N>_dtl / #show_ext_<N>_dtl in the initial HTML, fetch them dynamically.
          if (relPath.startsWith('exam.php')) {
            const semOptions = parseSelectSemesterOptions(subPage.html);
            const scriptUrlMatch = subPage.html.match(
              /function\s+show_(?:int|ext|esa)_exam[\s\S]{0,600}?["']([a-zA-Z0-9_./-]+\.php\??[^"']*)["']/i
            );
            for (const opt of semOptions) {
              const hasPreRendered =
                new RegExp(`id\\s*=\\s*["']show_(?:int|ext|esa)_${opt.value}_dtl["']`, 'i').test(
                  subPage.html
                );
              if (hasPreRendered) continue;

              const candidateRelUrls = [
                scriptUrlMatch?.[1] ? `${scriptUrlMatch[1]}${opt.value}` : null,
                relPath.replace('&1&', `&${opt.value}&`),
              ].filter((u): u is string => Boolean(u) && u !== relPath);

              for (const cand of candidateRelUrls) {
                try {
                  const semUrl = new URL(cand, portalBaseUrl).toString();
                  const semPage = await this.fetchWithCookies(semUrl, jar);
                  if (
                    semPage.status < 400 &&
                    !semPage.finalUrl.includes('login.php') &&
                    (semPage.html.includes('tbl_int') || semPage.html.includes('Course Code'))
                  ) {
                    collectedPages.push(`<!-- JIT_SEMESTER:${opt.semester} -->\n${semPage.html}`);
                    break;
                  }
                } catch {
                  // Ignore optional semester fetch failures
                }
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof AppError) {
          throw err;
        }
        // Ignore optional non-profile sub-page network errors
      }
    }

    const payload = buildSyncPayloadFromPortalPages(
      collectedPages,
      rollNumber.trim().toUpperCase(),
      userId,
      profileSourceUrl
    );

    return {
      payload,
      finalUrl: profileSourceUrl,
      cookies: jar.toEntries(),
    };
  }

  async refreshWithCookies(
    rollNumber: string,
    userId: string,
    cookies: Array<[string, string]>
  ): Promise<RovanLoginResult> {
    if (cookies.length === 0) {
      throw new AppError(
        401,
        'PORTAL_SESSION_FAILED',
        'No active JIT ROVAN session cookie. Enter your portal password in Settings to sync.'
      );
    }
    const jar = new CookieJar(cookies);
    return this.fetchPortalPagesWithJar(jar, rollNumber, userId);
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
      if (err instanceof AppError) throw err;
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
        'College portal requested browser verification. Please try again shortly.'
      );
    }

    const hidden = extractHiddenInputs(loginPage.html);
    if ((hidden.captcha_security ?? 'N').toUpperCase() === 'Y') {
      throw new AppError(
        403,
        'PORTAL_CAPTCHA_REQUIRED',
        'College portal has CAPTCHA enabled. Sign in on jitsriperumbudur.org first and retry.'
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

    const postUrlObj = new URL(loginPage.finalUrl);
    postUrlObj.searchParams.set('action', 'process');
    const postUrl = postUrlObj.toString();

    const postResult = await this.fetchWithCookies(postUrl, jar, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: new URL(loginPage.finalUrl).origin,
        Referer: loginPage.finalUrl,
      },
      body: formBody.toString(),
    });

    if (postResult.status >= 400) {
      throw new AppError(
        502,
        'PORTAL_HTTP_ERROR',
        `jitsriperumbudur.org returned HTTP ${postResult.status} on login submit`
      );
    }

    const stillOnLoginForm =
      postResult.html.includes('name="frmLogin"') ||
      postResult.html.includes("name='frmLogin'") ||
      postResult.html.includes('id="pass_word"') ||
      postResult.html.toLowerCase().includes('invalid register no');

    if (stillOnLoginForm) {
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid Roll No or Password on jitsriperumbudur.org/studentlogin/'
      );
    }

    return this.fetchPortalPagesWithJar(
      jar,
      rollNumber,
      userId,
      [postResult.html],
      postResult.finalUrl
    );
  }
}
