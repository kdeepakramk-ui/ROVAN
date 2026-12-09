Initialize a TypeScript monorepo named `jit-campus-suite` for an unofficial college HRMS & student portal plugin + mobile application inspired by Zoho People and tailored for Jeppiaar Institute of Technology (JIT).

### 1. Workspace & Monorepo Structure
Use npm workspaces with the following structure:
- `AGENTS.md` (Root project rules: strict TypeScript, adapter pattern enforcement, Shadow DOM CSS isolation for web plugin, and verification test commands)
- `packages/shared`: Shared TypeScript interfaces, Zod validation schemas, and API response types (`User`, `Role`, `LeaveRequest`, `HelpDeskTicket`, `Circular`, `AttendanceRecord`, `ExamPerformance`).
- `apps/server`: Node.js + Express + TypeScript backend API with JWT + RBAC middleware (`ADMIN`, `HOD`, `FACULTY`, `STUDENT`).
- `apps/web-plugin`: React + Vite + TypeScript embeddable widget (compiled in IIFE library mode with Shadow DOM) + Manifest V3 Chrome Extension wrapper so it can overlay onto `https://www.jeppiaarinstitute.org/` during demos without touching live servers.
- `apps/mobile`: Expo (React Native + Expo Router + TypeScript) mobile app configured for npm workspaces.

### 2. Core Backend Architecture (`apps/server`)
Implement two cleanly separated data layers behind unified REST endpoints (`/api/v1/...`):
1. **Core Zoho-Style Modules (Full Read/Write via Prisma + PostgreSQL or Mongoose + MongoDB — scaffold with clean repository classes and local dev seed data):**
   - **Leave & On-Duty (OD) Management:** Apply for Medical Leave, Casual Leave, or Event/Hackathon OD; multi-step approval workflow (`STUDENT/FACULTY` -> `HOD` -> `ADMIN`).
   - **Geo-Fenced Attendance Check-In:** Verify campus coordinates (`12.8732° N, 79.9462° E`, 300m radius) on check-in.
   - **HR Help Desk (Cases):** Ticketing system for academic/admin issues with ticket IDs, categories, priority, status (`OPEN`, `IN_PROGRESS`, `RESOLVED`), and comment threads.
   - **Department Circulars & Announcements:** Department-filtered (`IT`, `CSE`, `AI&DS`, `CSBS`, `ECE`, `MECH`, `S&H`, `MBA`) live notice board.
2. **Pluggable Bridge Layer (`src/adapters/CollegeDataAdapter.ts`):**
   - Define a strict `ICollegeDataAdapter` interface for legacy portal modules: `getAttendance(userId)`, `getCIAPerformance(userId)`, `getSEAPerformance(userId)`, `getExamApplications(userId)`, and `getStudentProfile(userId)`.
   - Implement `MockBridgeAdapter` for Phase 1 returning realistic JIT student/faculty JSON data (matching Rovan portal fields), designed so we can swap in `OfficialApiAdapter` or `FullStackDbAdapter` later with zero frontend changes.

### 3. Frontend Clients
- **`apps/web-plugin`:** Build a sleek floating launcher + slide-over drawer inside a Shadow DOM (`jit-campus-widget.js`) plus a `manifest.json` Chrome Extension content script. Include tabs for Live Circulars, Quick Leave/OD Request, Help Desk Ticket Tracker, and Attendance Margin Calculator.
- **`apps/mobile`:** Scaffold Expo Router tabs (`Home`, `Attendance & OD`, `Academics`, `Help Desk`, `Profile/ID`) connected to `apps/server` via a shared Axios client with `expo-secure-store` JWT persistence.

### 4. Execution & Verification Instructions
1. First, generate the `AGENTS.md` rule file and a complete implementation plan listing all files and dependencies to be created, then wait for my approval before writing code.
2. After approval, scaffold the monorepo, install dependencies, write unit/integration tests for the `BridgeAdapter` and RBAC auth routes, and run `npm run build` across workspaces to verify zero TypeScript errors.