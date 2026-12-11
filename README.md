# JIT Campus+ (`jit-campus-suite`)

An unofficial, Zoho People–inspired portable HRMS & student portal companion for **Jeppiaar Institute of Technology (JIT)**, built as a strict TypeScript npm-workspaces monorepo that connects directly to the live college ROVAN IMS portal (`https://jitsriperumbudur.org/studentlogin/`).

---

## 1. Architecture Overview

```
+-------------------------------------------------------------------------+
|                           Frontend Clients                              |
|                                                                         |
|  1. apps/web-plugin (Chrome Extension MV3 + Shadow DOM Drawer)          |
|     - IIFE bundle: dist/jit-campus-widget.js + dist/manifest.json       |
|     - Overlays jitsriperumbudur.org/studentlogin/* & jeppiaarinstitute  |
|     - Tabs: Profile | Circulars | Leave/OD | Help Desk | 75% Calc       |
|                                                                         |
|  2. apps/mobile (Expo + React Native + Expo Router)                     |
|     - Axios client + expo-secure-store JWT + expo-location GPS          |
|     - Tabs: Home | Attendance & OD | Academics | Help Desk | Profile/ID |
+-----------------------------------+-------------------------------------+
                                    |  REST JSON (/api/v1/*) + Bearer JWT
                                    v
+-------------------------------------------------------------------------+
|                    apps/server (@jit-campus/server)                     |
|                                                                         |
|  Auth & Security Layer                                                  |
|  - POST /api/v1/auth/login -> AuthService (no password hashing in live) |
|  - authenticateJWT + requireRole('ADMIN' | 'HOD' | 'FACULTY' | 'STUDENT')
|                                                                         |
|  Layer 1: Core Zoho-Style HRMS (src/repositories/ + src/services/)      |
|  - Leave & OD multi-step approval (STUDENT/FACULTY -> HOD -> ADMIN)     |
|  - Geo-Fenced Check-In (12.8732 N, 79.9462 E, 300m radius)              |
|  - HR Help Desk Cases (JIT-HD-XXXX + comment threads)                   |
|  - Department Circulars (IT, CSE, AI&DS, CSBS, ECE, MECH, S&H, MBA)     |
|                                                                         |
|  Layer 2: Pluggable Portal Bridge (ICollegeDataAdapter)                 |
|  - LivePortalBridgeAdapter <-> RovanPortalClient <-> rovanHtmlParser    |
+-----------------------------------+-------------------------------------+
                                    |  HTTP Form POST + Session CookieJar
                                    v
+-------------------------------------------------------------------------+
|         Live College Website: https://jitsriperumbudur.org/studentlogin/|
|  - login.php?done=/studentlogin/ (?action=process)                      |
|  - iframe#forms -> home.php, personal.php, attendance.php,              |
|    exam.php (CA/ESA), notice_board.php, view_exam_application.php       |
+-------------------------------------------------------------------------+

Shared Contracts: packages/shared (@jit-campus/shared)
- Canonical TypeScript types, Zod schemas, geo-fence & 75% attendance math
```

---

## 2. Main Files That Connect to the College Website

### Primary Server Connector: `apps/server/src/adapters/RovanPortalClient.ts`
**`RovanPortalClient`** is the core file responsible for connecting the application to `https://jitsriperumbudur.org/studentlogin/`:
1. **Session & Cookie Management (`CookieJar`):** Sends a `GET` request to `https://jitsriperumbudur.org/studentlogin/`, follows the redirect to `login.php?done=/studentlogin/`, and captures `PHPSESSID` and hidden form inputs (`act`, `assign_value`, `continue`, `captcha_security`).
2. **CAPTCHA Guard:** Checks `captcha_security` and Cloudflare challenge markers — if `captcha_security === 'Y'`, it stops with `403 PORTAL_CAPTCHA_REQUIRED` rather than attempting to bypass security checks.
3. **Credential Submission:** Posts `application/x-www-form-urlencoded` (`user_name=<RollNo>&pass_word=<Password>`) to `?action=process`, following HTTP `302`/`303`, `<meta http-equiv="refresh">`, and JS `window.location` redirects. If the login form reappears, it throws `401 INVALID_CREDENTIALS`.
4. **Module Fetching (Profile First):** Once authenticated, it fetches the real ROVAN IMS sub-pages in order over the session cookie jar:
   - `personal.php` (Student Profile — fetched first)
   - `attendance.php` (Monthly & total attendance)
   - `exam.php?act=viewscreen&1&type=CA` (CIA internal marks)
   - `exam.php?act=viewscreen&1&type=ESA` (SEA external marks)
   - `notice_board.php` (College notice board)
   - `view_exam_application.php` (Exam application status)

### HTML Parser: `apps/server/src/adapters/rovanHtmlParser.ts`
Parses the raw HTML returned by `RovanPortalClient` into strongly typed `@jit-campus/shared` objects with **zero synthetic fallbacks** (any field missing on the portal page strictly returns `null`):
- **`parseProfileFromPortalHtml()`:** Reads both 2-column and 3-column (`[label, td.horizontal_gap1 spacer, value]`) rows from `personal.php`, converts Roman-numeral semesters (e.g., `IV` -> `4`), and preserves all discovered fields inside `rawFields`.
- **`parseAttendanceFromPortalHtml()`:** Parses `div#show_1_attdtl` -> `table.display_font` (`MONTH | D | A | P`, `TOT`, `PERC`).
- **`parseCiaFromPortalHtml()`:** Parses `table.tbl_int` (`Course Code | Course Name | Internal Mark`).
- **`parseNoticesFromPortalHtml()`:** Extracts notice cards from `div#width` inside `notice_board.php`.

### Adapter & Auth Wiring
- **`apps/server/src/adapters/CollegeDataAdapter.ts`:** Defines `ICollegeDataAdapter` and `LivePortalBridgeAdapter`, storing real synced portal data per user behind `/api/v1/bridge/*` (`attendance`, `cia`, `sea`, `exam-applications`, `profile`, and `sync`).
- **`apps/server/src/services/auth.service.ts`:** In `PORTAL_AUTH_MODE=live`, delegates login directly to `RovanPortalClient` (no password hashes stored), upserts the user profile metadata, hydrates `LivePortalBridgeAdapter`, and returns `{ token, user, profile }`.

### Browser Extension DOM Collector: `apps/web-plugin/src/widget/portalCollector.ts`
When the Chrome Extension is loaded directly onto `https://jitsriperumbudur.org/studentlogin/*`, clicking **Sync** runs `collectPortalDataFromDom()`, which inspects both the top document and `iframe#forms` (`contentDocument`) and sends real extracted data to `POST /api/v1/bridge/sync`.

---

## 3. Monorepo Directory Structure

```text
jit-campus-suite/
├── AGENTS.md
├── package.json
├── tsconfig.base.json
├── packages/
│   └── shared/                 # @jit-campus/shared (Zod schemas, geo & attendance math)
│       └── src/
│           ├── types/enums.ts
│           ├── schemas/        # user, leave, attendance, helpdesk, circular, academics
│           └── utils/          # geo.ts, attendance.ts
└── apps/
    ├── server/                 # @jit-campus/server (Express + JWT/RBAC + Prisma + Bridge)
    │   ├── prisma/schema.prisma
    │   ├── src/
    │   │   ├── adapters/       # RovanPortalClient.ts, rovanHtmlParser.ts, CollegeDataAdapter.ts
    │   │   ├── middleware/     # auth.middleware.ts, validate.middleware.ts, error.middleware.ts
    │   │   ├── repositories/   # MemoryRepositories.ts, PrismaRepositories.ts
    │   │   ├── services/       # auth, leave, checkin, helpdesk, circular
    │   │   └── routes/v1/      # auth, bridge, leaves, checkins, helpdesk, circulars
    │   └── tests/              # rovanPortalClient.test.ts, bridgeAdapter.test.ts, rbacAuth.test.ts
    ├── web-plugin/             # @jit-campus/web-plugin (Shadow DOM IIFE + Chrome MV3)
    │   ├── public/manifest.json
    │   ├── vite.config.ts
    │   └── src/widget/         # main.tsx, App.tsx, portalCollector.ts, components/*
    └── mobile/                 # @jit-campus/mobile (Expo Router + SecureStore + Location)
        ├── app/                # login.tsx, (tabs)/[index, attendance, academics, helpdesk, profile]
        └── src/                # api/client.ts, context/AuthContext.tsx
```

---

## 4. Running & Verifying Locally

### Install Dependencies
```bash
npm install
```

### Build & Typecheck All Workspaces
```bash
npm run build
```

### Run Unit & Integration Tests
```bash
npm test
```

### Start Local Development Servers
- **Backend API (`http://localhost:4000`):**
  ```bash
  npm run dev:server
  ```
- **Web Plugin Preview (`http://localhost:5173`):**
  ```bash
  npm run dev:web
  ```
- **Mobile App (`http://localhost:8081`):**
  ```bash
  npm run dev:mobile
  ```

### Load as Chrome Extension (Overlay on `jitsriperumbudur.org`)
1. Run `npm run build` so `apps/web-plugin/dist/` contains `jit-campus-widget.js` and `manifest.json`.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `apps/web-plugin/dist`.
3. Keep the backend server running (`http://localhost:4000`) and visit `https://jitsriperumbudur.org/studentlogin/`.

---

## 5. Environment Variables (`apps/server/.env`)

See [`apps/server/.env.example`](apps/server/.env.example):
- `PORT=4000`
- `JWT_SECRET=...`
- `PORTAL_AUTH_MODE=live` (`live` authenticates against `ROVAN_PORTAL_URL`; `local` is for offline testing)
- `ROVAN_PORTAL_URL=https://jitsriperumbudur.org/studentlogin/`
- `DATA_STORE=memory` (switch to `prisma` with PostgreSQL `DATABASE_URL` and run `npm run prisma:generate --workspace=apps/server`)
