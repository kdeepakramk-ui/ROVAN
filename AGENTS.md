# AGENTS.md — JIT Campus Suite (`jit-campus-suite`)

This repository is an npm-workspaces TypeScript monorepo for an unofficial college HRMS & student portal plugin + mobile application inspired by Zoho People and tailored for **Jeppiaar Institute of Technology (JIT)**.

## 1. Monorepo Architecture
- `packages/shared` (`@jit-campus/shared`): Canonical TypeScript types, Zod validation schemas, API response envelopes, geo-fence math (`12.8732° N, 79.9462° E`, `300m` radius), and attendance margin utilities. **Zero framework runtime dependencies** (only `zod`).
- `apps/server` (`@jit-campus/server`): Node.js + Express + TypeScript backend API under `/api/v1/...` with JWT authentication and RBAC (`ADMIN`, `HOD`, `FACULTY`, `STUDENT`).
- `apps/web-plugin` (`@jit-campus/web-plugin`): React + Vite + TypeScript embeddable widget compiled in IIFE library mode (`jit-campus-widget.js`) inside a closed/open **Shadow DOM** + Manifest V3 Chrome Extension (`manifest.json`) targeting `https://*.jeppiaarinstitute.org/*` and `https://*.jitsriperumbudur.org/studentlogin/*`.
- `apps/mobile` (`@jit-campus/mobile`): Expo (React Native + Expo Router + TypeScript) mobile app configured for npm workspaces with `expo-secure-store` JWT persistence.

## 2. Engineering Rules & Conventions
1. **Strict TypeScript Everywhere:**
   - All packages and apps must inherit strict compiler checks (`"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`).
   - Do not use `any` unless bridging untyped third-party boundaries with an explicit justification comment.
   - Share all domain contracts (`User`, `Role`, `LeaveRequest`, `HelpDeskTicket`, `Circular`, `AttendanceRecord`, `ExamPerformance`) from `@jit-campus/shared`. Never duplicate DTOs or Zod schemas in frontend apps or server routes.

2. **Pluggable Adapter Pattern (`ICollegeDataAdapter`):**
   - Legacy college portal data (Attendance, CIA performance, SEA performance, Exam applications, Student profile) MUST ONLY be accessed through `apps/server/src/adapters/CollegeDataAdapter.ts` (`ICollegeDataAdapter`).
   - Route handlers and services must depend on the `ICollegeDataAdapter` interface, never on `LivePortalBridgeAdapter` concrete internals.
   - Future `OfficialApiAdapter` or `FullStackDbAdapter` implementations must implement `ICollegeDataAdapter` without altering `/api/v1/bridge/*` response contracts or frontend clients.

3. **Core Zoho-Style Data Layer Separation:**
   - Core HRMS modules (Leave & OD multi-step workflow, Geo-Fenced Check-In, HR Help Desk Cases, Department Circulars) live in clean repository classes (`src/repositories/`) decoupled from Express controllers and the legacy bridge adapter.
   - Leave/OD approval transitions must strictly enforce `STUDENT/FACULTY -> PENDING_HOD -> HOD approves -> PENDING_ADMIN -> ADMIN approves -> APPROVED` (or `REJECTED` by `HOD`/`ADMIN` at their active stage).

4. **Shadow DOM CSS Isolation (`apps/web-plugin`):**
   - All widget styles MUST be injected inside the `ShadowRoot` (`attachShadow({ mode: 'open' })`) via inline style injection (`?inline`) rather than polluting `document.head` or relying on host page styles.
   - Never assume host page CSS resets or Tailwind globals exist on `https://www.jeppiaarinstitute.org/`.
   - Compiled output must produce a self-contained IIFE bundle (`dist/jit-campus-widget.js`) alongside `dist/manifest.json` so it can be loaded directly as an unpacked Manifest V3 Chrome Extension.

5. **Security & RBAC:**
   - Every `/api/v1/*` route (except `/api/v1/auth/login`, `/api/v1/auth/register`, and `/api/v1/health`) must require `authenticateJWT` middleware.
   - Mutating approval/admin routes must enforce `requireRole(...)` checks.

## 3. Verification & Build Commands
Run these from the repository root (`jit-campus-suite`):

- **Install all workspace dependencies:**
  ```bash
  npm install
  ```
- **Run backend unit & integration tests (BridgeAdapter + RBAC Auth routes):**
  ```bash
  npm test
  ```
- **Build & typecheck all workspaces (must pass with zero TypeScript errors):**
  ```bash
  npm run build
  ```
- **Start local backend server (seeded dev data):**
  ```bash
  npm run dev:server
  ```
- **Start web plugin dev preview:**
  ```bash
  npm run dev:web
  ```
- **Generate Prisma Client (when using PostgreSQL persistence):**
  ```bash
  npm run prisma:generate --workspace=apps/server
  ```
