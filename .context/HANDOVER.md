# 🤝 AGENT HANDOVER DOCUMENT
> **Living Context for Seamless Agent-to-Agent Session Continuity**  
> *Project: Riders Bay Smart Scrambler E-Bike | SIEP Season 7.0 (ISIEINDIA)*  
> *Last Updated:* 2026-12-16 15:28 IST | **Branch:** `main` | **Head:** `036f9cf` + Faculty Mentor Portal Login (`deore.hscoe@snjb.org`)

---

## 📌 1. WHAT WAS ACCOMPLISHED IN THIS SESSION
1. **Added Faculty Mentor Portal Login (`deore.hscoe@snjb.org`, 2026-12-16):**
   - Added `Prof. Deore H.S.` (`mentor-deore`, `deore.hscoe@snjb.org`, role `Faculty Mentor & Advisor`, `isMentor: true`, `isCore: true`, `isLead: true`, `tier: 1`, `teamId: 'core'`, photo `/team/prof_deore.jpg`, default 6-digit PIN `935200`) to `BASELINE_ROSTER_DATA` in [members.ts](file://web/src/lib/members.ts).
   - Preserved `isMentor` across [firestoreService.ts](file://web/src/lib/firestoreService.ts), [members/route.ts](file://web/src/app/api/members/route.ts), and [passwords/route.ts](file://web/src/app/api/passwords/route.ts).
   - Updated [TeamSection.tsx](file://web/src/components/TeamSection.tsx) so `/about` updates the Faculty Mentor card without duplicating `Prof. Deore H.S.` into the 23-student list, and added a `Faculty Mentor` badge in [CredentialsVaultTab.tsx](file://web/src/components/dashboard/CredentialsVaultTab.tsx).
2. **Fixes for Intermittent `0` Stats / Empty Lists (Firestore Quota Spike Resilience, 2026-12-15):**
   - Diagnosed `8 RESOURCE_EXHAUSTED: Quota exceeded.` in live Vercel runtime logs caused by aggressive multi-tab client polling (`10s`/`15s`/`30s`) and duplicate `roster_members` reads; when Firestore threw, GET routes previously returned `200 OK` with empty `source: 'local'` arrays and wiped client state/cache to `0`.
   - Added server-side per-collection in-memory TTL caching (`15s`–`60s`), `inFlightReads` deduplication, write-through cache invalidation (`writeDoc` / `deleteDocById`), and stale-on-error fallback (+`30s` cooldown) in [firestoreBackend.ts](file://web/src/lib/firestoreBackend.ts).
   - Eliminated duplicate `getLiveRoster()` reads in [meetingRouteHelpers.ts](file://web/src/app/api/meetings/meetingRouteHelpers.ts) + [meetings/route.ts](file://web/src/app/api/meetings/route.ts), and updated `GET` handlers in [meetings/route.ts](file://web/src/app/api/meetings/route.ts), [tasks/route.ts](file://web/src/app/api/tasks/route.ts), [logs/route.ts](file://web/src/app/api/logs/route.ts), and [materials/route.ts](file://web/src/app/api/materials/route.ts) to return `503` (instead of empty `source: 'local'` `200 OK`) when `isFirestoreBackendReady()` is true and Firestore fails.
   - Reduced client polling frequency and added focus/visibility cooldowns + local cache guards in [useDashboardData.ts](file://web/src/components/dashboard/hooks/useDashboardData.ts) (`45s` poll, `15s` cooldown), [useDeckNotificationsSync.ts](file://web/src/components/navigation/useDeckNotificationsSync.ts) (`60s` poll, `20s` cooldown), and [MeetingsTab.tsx](file://web/src/components/dashboard/meetings/MeetingsTab.tsx) (`30s` poll, `12s` cooldown, one-time `/api/members` fetch on mount, `siep_meetings_cache_v1` `localStorage` persistence, and a clear `503` quota warning banner so users never mistake quota blocks for deleted data).
   - Fixed cascade/duplicate read multipliers in [AuthContext.tsx](file://web/src/context/AuthContext.tsx) (`[user]` -> `[user?.email]` with `syncedEmailRef` + preserving `savedUser` name/photo), [useDashboardData.ts](file://web/src/components/dashboard/hooks/useDashboardData.ts) (scoped `/api/passwords` fetch strictly to `activeTab === 'accounts'` + keyed dashboard load on `userEmail`), and [useDeckNotificationsSync.ts](file://web/src/components/navigation/useDeckNotificationsSync.ts) (`userRef`, `120s` poll, `45s` cooldown, fixed `focus` listener leak), plus CDN edge caching (`s-maxage`) on public directory endpoints (`/api/members`, `/api/profile`) and longer server TTLs (`45s`–`120s`) in [firestoreBackend.ts](file://web/src/lib/firestoreBackend.ts).
2. **Earlier Session Milestones (Already Pushed to `main`):**
   - Profile "Connect with Google" OAuth Addon, interactive Month/Week Calendar + Streamlined Meet Modal, Notion removal, `/privacy` page, Leads Google Meet PDF guide (`docs/SIEP_Leads_Google_Meet_Guide.pdf`), auto-https Meet URL normalization (`b5bd8dd`), Join Meet link + Copy button fix (`3743af8`), and `Excused` Firestore credential fix (`c3e146d`).

---

## 📂 2. MODIFIED FILES (CURRENT FIX)
- `web/src/lib/members.ts`
- `web/src/lib/firestoreService.ts`
- `web/src/app/api/members/route.ts`
- `web/src/app/api/passwords/route.ts`
- `web/src/components/TeamSection.tsx`
- `web/src/components/dashboard/CredentialsVaultTab.tsx`
- `.context/HANDOVER.md`

### Previously Modified (Quota Spike Resilience):
- `web/src/lib/firestoreBackend.ts`
- `web/src/app/api/meetings/meetingRouteHelpers.ts`
- `web/src/app/api/meetings/route.ts`
- `web/src/app/api/tasks/route.ts`
- `web/src/app/api/logs/route.ts`
- `web/src/app/api/materials/route.ts`
- `web/src/components/dashboard/hooks/useDashboardData.ts`
- `web/src/components/navigation/useDeckNotificationsSync.ts`
- `web/src/components/dashboard/meetings/MeetingsTab.tsx`
- `.context/HANDOVER.md`

---

## ⚠️ 3. VERIFICATION & RUNTIME STATUS
- `cd web && bun ./node_modules/typescript/bin/tsc --noEmit` -> **Passed (0 errors)**
- `cd web && bun ./node_modules/eslint/bin/eslint.js ...` -> **Passed (0 errors)**
- Note: `web/data/siep_store.json` remains an uncommitted local runtime file — do not commit.

---

## ⚡ 4. IMMEDIATE NEXT STEPS
- [ ] Commit & push mentor login changes to `main` (and verify live Vercel deployment).
- [ ] Add `deore.hscoe@snjb.org` (and/or their personal Gmail if used for Meet) to Google Cloud OAuth Test Users / verify Google Meet connection (`Connect with Google` in Profile) when ready.
- [ ] Monitor Vercel runtime logs over the next 24h to confirm Firebase Spark daily read quota resets smoothly (resets daily at Midnight Pacific / 1:30 PM IST) and `RESOURCE_EXHAUSTED` drops sharply.
- [ ] Publish updated [firestore.rules](file://firestore.rules) in Firebase Console if any pending rule edits remain.
- [ ] Complete Google Cloud Auth Platform OAuth verification if still in progress.
