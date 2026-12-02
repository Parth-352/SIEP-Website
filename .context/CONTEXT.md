# 🌐 RIDERS BAY LIVING CODEBASE CONTEXT
> **High-Level Project Context, Engineering Squads & Active Repository State**  
> *Project: Riders Bay Smart Scrambler E-Bike | SIEP Season 7.0 (ISIEINDIA)*  
> *Institution: SNJB's KBJ College of Engineering, Chandwad, Nashik*  
> *Companion Documents:* [.context/INDEX.md](file://.context/INDEX.md) | [.context/CODEBASE_MAP.md](file://.context/CODEBASE_MAP.md) *(Kya Cheez Kidhar Hai)* | [.context/ARCHITECTURE.md](file://.context/ARCHITECTURE.md) | [.context/DATABASE.md](file://.context/DATABASE.md) | [.context/DECISIONS.md](file://.context/DECISIONS.md) | [.context/HANDOVER.md](file://.context/HANDOVER.md)  
> *Last Synced:* 2026-11-16 06:50 IST (Daily Context Synchronization)

---

## 📌 1. PROJECT ESSENTIALS & MISSION
Riders Bay is an electric vehicle development team designing and fabricating an indigenous **Smart Scrambler Electric Motorcycle** for the **Student Innovation Electric Pursuit (SIEP Season 7.0)** organized by ISIEINDIA.

- **Vehicle Architecture:** High-strength Chromoly steel spaceframe, 72V 40Ah swappable Li-ion battery pack with smart BMS, 5 kW peak BLDC mid-drive powertrain, and an ESP32 CAN 2.0B telemetry unit.
- **3D Digital Twin Pipeline:** Real-time 3D web inspection model with component explosion and stress overlays (`Electric_Scrambler_Exo.blend`, `web/public/moto.glb`, `web/public/chassis.glb`). *Staged for physical unveiling per ADR-031.*
- **Web Application (`/web`):** Next.js 16.4.5, React 19.3.0, Tailwind CSS v4, Firebase Firestore & PIN auth. Features real-time Engineering Dashboard, unified Kanban sprint board, workshop daily build logs with Google Drive video streaming, dedicated Research & Materials repository, Master Role & Team Governance console, official SIEP 7.0 Rulebook AI Copilot with non-overridable citations, and dynamic public showcase.

---

## 👥 2. ENGINEERING SQUAD STRUCTURE (9 SQUADS + CORE)

| Squad / Domain | Technical Scope | Lead Area & Key Objectives |
| :--- | :--- | :--- |
| **Chassis** (`mechanical`) | Spaceframe, geometry, ergonomics | Chromoly 4130 tubular lattice, weight optimization, TIG welding |
| **Powertrain** (`mechanical`) | Motor, inverter, transmission | 5 kW peak BLDC mid-drive, reduction chain, sprocket ratios |
| **Battery** (`entc` / `research`) | Pack assembly, thermal, BMS | 72V 40Ah battery pack, cell balancing, safety disconnect |
| **Electronics** (`entc`) | Wiring harness, low-voltage power | 12V DC-DC converter, relays, lights, instrumentation, PDU |
| **Telemetry** (`software`) | IoT, CAN bus, sensor network | ESP32-S3, CAN 2.0B at 500 kbps, cloud telemetry, web portal |
| **Brakes** (`mechanical`) | Hydraulic stopping, regen | Dual disc brakes, regenerative braking integration, calipers |
| **Suspension** (`mechanical`) | Dynamics, damping, handling | Inverted front forks (USD), rear adjustable monoshock |
| **Safety** (`entc` / `core`) | HV interlocks, crash sensors | Inertia switch, insulation monitor, emergency kill switch |
| **Marketing** (`socialmedia` / `sponsorship`) | Sponsorships, social media, media | Brand identity, sponsor deck, competition documentation |
| **Core** (`core`) | Team Leadership & Governance | Technical compliance, rulebook adherence, sprint management |

---

## 📜 3. RECENT GIT COMMITS & REPOSITORY ACTIVITY
- `34b0adf` - `refactor(bifurcation): modularize all page routes over 300 lines and establish 300-line index-ahead record system`
- `f3ceef7` - `docs(context): establish authoritative codebase map and directory guide (kya chize kidhar hai)`
- `f36e142` - `docs(handover): record commit 5fd9b6d`
- `5fd9b6d` - `refactor(bifurcation): modularize TeamTasksTab, MaterialsTab, and TeamSection into single-responsibility suites`
- `6ef7be0` - `docs(handover): record Vercel live deployment verification`

> **Active Repository & Working Tree State:**  
> Clean working tree on `main`, up to date with `origin/main`. TypeScript compiles clean with 0 errors (`cd web && npx tsc --noEmit`). Production build compiles all 33 static & dynamic routes cleanly in ~2.1s under Turbopack (`npm run build`).

---

## 📁 4. WORKSPACE DIRECTORY STRUCTURE MAP
```
SIEP Website/
├── .context/                      # Living Agent Memory Hub (<300 lines per file)
│   ├── INDEX.md                   # Master records registry & 300-line standard
│   ├── CODEBASE_MAP.md            # Complete directory map (Kya cheez kidhar hai)
│   ├── ARCHITECTURE.md            # System architecture, stack & UI topology
│   ├── DATABASE.md                # Firestore database schemas & access models
│   ├── CONTEXT.md                 # Project mission, squads & git activity
│   ├── DECISIONS.md               # Architecture Decision Records (ADRs 001 - 034)
│   ├── decisions/                 # Sharded ADR volumes (VOL1, VOL2, VOL3)
│   └── HANDOVER.md                # Active tasks & agent pickup points
├── web/                           # Next.js 16.4.5 + React 19 Web Application
│   ├── data/
│   │   └── siep_rulebook_index.json # 46-page Vision OCR index of official SIEP 7.0 Rulebook
│   ├── public/                    # 3D assets (moto.glb, chassis.glb), PWA sw.js, media
│   ├── src/
│   │   ├── app/                   # App Router pages (All 16 routes strictly < 300 lines):
│   │   │   ├── api/               # API routes (ai/copilot, members, roles, materials, tasks, logs, etc.)
│   │   │   ├── copilot/           # Dedicated SIEP 7.0 Rulebook AI Copilot route (166 lines)
│   │   │   ├── dashboard/         # Command Center with 10 operational views (267 lines)
│   │   │   ├── login/             # PIN authentication & reset portal (142 lines)
│   │   │   ├── contact/           # Team contact and partnership inquiry page (59 lines)
│   │   │   ├── log/               # Daily workshop engineering log archive (237 lines)
│   │   │   ├── competition/       # SIEP 7.0 rulebook & milestone tracker (283 lines)
│   │   │   ├── about/             # Dynamic team roster & history (188 lines)
│   │   │   ├── bike/              # Complete engineering showcase & CAD schematic (82 lines)
│   │   │   └── page.tsx           # Marketing Landing Page & Hero Stage (18 lines)
│   │   ├── components/            # React 19 UI components & Three.js 3D viewers
│   │   │   ├── bike/              # The Bike Engineering Showcase Suite (ADR-031)
│   │   │   ├── copilot/           # Rulebook Copilot Suite (ADR-026, ADR-027)
│   │   │   ├── dashboard/         # hooks/, layout/, tasks/, materials/, roles/
│   │   │   ├── log/               # Modular Build Log Suite (ADR-029)
│   │   │   ├── login/             # Modular Login Suite & forgot/ (ADR-034)
│   │   │   ├── contact/           # Modular Contact Suite (ADR-034)
│   │   │   ├── navigation/        # Modular Navigation Engine (ADR-030)
│   │   │   ├── tasks/             # Modular Tasks Suite & modal/ (ADR-030)
│   │   │   ├── team/              # Modular Team Showcase Suite (ADR-033)
│   │   │   ├── notifications/     # NotificationDrawer.tsx (Personal deck alerts)
│   │   │   ├── profile/           # ProfileView.tsx, PinChangeForm.tsx
│   │   │   └── shared/            # OperationsBanner.tsx, StatCard.tsx, CreateTaskModal.tsx
│   │   ├── context/               # AuthContext.tsx (PIN auth & multi-domain roles)
│   │   └── lib/                   # Persistence, types, and official directory baseline:
│   │       ├── firestoreService.ts# Cloud Firestore SDK connector with fallback
│   │       ├── geminiService.ts   # Gemini 2.5 Flash client & heuristic auto-bifurcation
│   │       ├── rulebookService.ts # Dual-domain grounding, vehicle specs, citations & deterministic synthesis
│   │       ├── notifications.ts   # Personalized alerts & Web Push triggers
│   │       ├── members.ts         # 23-member baseline directory, getMemberDomains(), isParthMasterAdmin()
│   │       ├── store.ts           # In-memory store fallback with baseline merging
│   │       ├── session.ts         # Cookie session encoding/decoding
│   │       ├── teams.ts           # Domain metadata & squad configuration
│   │       └── types.ts           # TypeScript domain definitions
│   └── package.json               # Next.js 16.4.5, React 19.3.0, Tailwind v4
├── scripts/                       # Context validation & build helper scripts
│   └── context-check.sh           # Daily context verification script
├── Electric_Scrambler_Exo.blend   # Authoritative Blender 5.2.2 LTS 3D digital twin
├── AGENTS.md                      # Agent operating rules & protocols
├── context.md                     # Blender 3D scene & MCP documentation
└── EVERYTHINGUWANNAKNOW.MD         # Full technical vehicle specs & roster
```

---

## ⚡ 5. KEY RUNTIME CONSTRAINTS & CONVENTIONS
- **PIN Authentication:** Universal fallback PIN `935200`. Custom PINs stored per member in Firestore `member_passwords/{cleanEmail}` with automatic alias sync for Parth's email.
- **Master Role Authority:** Strictly guarded by `isParthMasterAdmin(email)` matching `parthkshirsagrr@gmail.com` and its alias. Non-authorized access to `/roles` or `/api/roles` is blocked.
- **Absolute Domain Equality:** All assigned squads exist in `domains: TeamId[]` with 100% equal prominence and badges. No primary/secondary hierarchy (ADR-021).
- **Universal 300-Line Upper Bound & Index-Ahead Record System (ADR-034):** Zero source files or record files exceed 300 lines; every modular directory contains an index manifest.
- **Modular Component Architecture (ADR-029, ADR-030, ADR-033):** Monolithic components bifurcated into single-responsibility suites.
- **3D Model Staging Protocol (ADR-031, ADR-032):** The 3D model viewer is staged pending pre-competition scrutiny; CAD 2D blueprint active; raw GLBs preserved in `web/public/`.
- **Dual-Domain AI Copilot & Citations (ADR-026, ADR-027):** Immutable server-side enforcement. All competition and scrutiny answers cite official Section and Page numbers; vehicle specifications grounded directly in `EVERYTHINGUWANNAKNOW.MD` and `bikeSpecsData.ts`.
- **Batch Document AI Processing (ADR-025):** Staged review queue with Gemini 2.5 Flash auto-bifurcation and offline heuristic fallback.
- **Dynamic Public Roster Sync:** Public site (`TeamSection.tsx`) and internal directory fetch real-time data from `/api/members`.
- **Dedicated Materials Repository (ADR-019):** Centralized hub at `/materials` (`MaterialsTab.tsx`) with direct Google Drive resumable streaming up to 5 GB.
- **Three.js WebGL:** All 3D canvases must use dynamic imports with `ssr: false` to avoid hydration mismatches.
- **Zero-Emoji Rule:** All UI elements in `web/src` must use SVG vector icons or text badges; zero emojis.
- **Clean Type Safety:** Always verify with `cd web && npx tsc --noEmit`.
