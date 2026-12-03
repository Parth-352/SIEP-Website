# 🤝 AGENT HANDOVER DOCUMENT
> **Living Context for Seamless Agent-to-Agent Session Continuity**  
> *Project: Riders Bay Smart Scrambler E-Bike | SIEP Season 7.0 (ISIEINDIA)*  
> *Last Updated:* 2026-12-04 00:20 IST | **Branch:** `main` | **Head:** `597cb1f` (+ Mobile/Web Unification + Cross-Device Task Sync & Notification Lifecycle Fix)

---

## 📌 1. WHAT WAS ACCOMPLISHED IN THIS SESSION
1. **Cross-Device Task Board Sync Fixes (Root Cause & Resolution):**
   - **Cache-Busting & Next.js 16 Dynamic Responses (`api/tasks/route.ts`, `taskRouteHelpers.ts`, `useDashboardData.ts`, `public/sw.js`):**
     - Added explicit `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate` headers on `GET /api/tasks` and `{ cache: 'no-store' }` on all `/api/tasks`, `/api/logs`, `/api/notifications`, `/api/materials` fetches.
     - Fixed IndexedDB hydration race condition in `useDashboardData.ts` (`hasFreshTasksRef` / `hasFreshLogsRef`), ignored offline cache placeholder `{ fromOfflineCache: true }` responses, bumped SW cache to `siep-pwa-v3` with network `cache: 'no-store'`, and added window `focus` + `visibilitychange` re-fetches.
   - **Real-Time Multi-Device Push Sync (`useDashboardData.ts`, `useDeckNotificationsSync.ts`):**
     - Wired Firestore `onSnapshot` subscriptions for `tasks` (and `task_notifications`) alongside 10s/30s fallback polling and `siep_task_synced` dispatch across `useDashboardTaskActions.ts` and `Navigation.tsx`.
   - **Strict Cloud Write Verification & Multi-Domain Task Creation (`api/tasks/route.ts`, `CreateTaskModal.tsx`, `DashboardModalsHost.tsx`):**
     - Verified `saveFirestoreTask` boolean result in `POST` / `PATCH` when Firebase is configured (no longer returning silent HTTP `201`/`200` if Firestore write fails), persisted `activities` to Firestore `task_activities`, synced `CreateTaskModal` state on open, allowed multi-domain members (`secondaryTeams` / `domains`) to pick among their squads, and surfaced real server error messages.
   - **Clean 3-Scope Architecture & Dashboard Scroll Behavior ([DashboardOverviewTab.tsx](file://web/src/components/dashboard/DashboardOverviewTab.tsx), [OverviewRecentTasksCard.tsx](file://web/src/components/dashboard/OverviewRecentTasksCard.tsx), [useDashboardFilters.ts](file://web/src/components/dashboard/hooks/useDashboardFilters.ts), [TeamTasksTab.tsx](file://web/src/components/dashboard/TeamTasksTab.tsx), [DesktopTaskTable.tsx](file://web/src/components/dashboard/tasks/DesktopTaskTable.tsx), [Navigation.tsx](file://web/src/components/Navigation.tsx)):**
     - **Dashboard (`DashboardOverviewTab` + `OverviewRecentTasksCard`):** Shows **all** project tasks across every squad to everyone, sorted last-assigned on top; clicking top KPI cards (`Total Tasks`, `In Progress`, `Completed`, `Overdue`) or squad bars filters inline and smoothly scrolls to `#dashboard-all-tasks` instead of jumping to `team_tasks`.
     - **Team Tasks (`useDashboardFilters` + `TeamTasksTab` + `DashboardTabContent`):**
       - Strictly scoped `filteredTasks` to the user's domain-specific tasks (`memberDomainIds` excluding `'core'`), verified against live Firestore (`0` tasks in `Team Tasks` for Parth when all 3 tasks are in `design`).
       - Wired the Website `My Tasks` pill button inside `TeamTasksTab` directly to `myAssignedTasks` (`myAssignedCount`, e.g., `1` for Parth's `"Testing 🫠🫠"` task across domains) so it behaves & syncs 1:1 with the Phone Web App's `Assigned` tab without adding a navbar tab.
     - **Service Worker Cache Refresh (`PwaInstallProvider.tsx`):** Registered `/sw.js` cleanly BEFORE standalone early return with `{ updateViaCache: 'none' }` + `reg.update()` so standalone PWAs and desktop browsers drop old `siep-pwa-v2` builds promptly after deployment.
     - **My Tasks (`Assigned`):** Shows strictly tasks assigned directly to the logged-in user (`isTaskAssignedToUser`), newest assigned first.
     - **Navigation & 4 Uniform Stages:** Synced `Navigation` active pill with `siep_tab_change` events, aligned `DesktopTaskTable` quick actions with `MobileTaskCard` (`Start Work` -> `Submit Review` -> `Approve`), and unified all 4 stage names (`To Do`, `In Progress`, `Under Review`, `Completed`) across Web, Mobile, and Notification labels (`notifications.ts`, `notificationService.ts`).
2. **Task Assignment, Stage Transitions & 3-Hourly Notification Lifecycle (`notificationService.ts`, `notificationStore.ts`, `notifications.ts`, `nativeNotifications.ts`, `api/notifications/**`, `NotificationDrawer.tsx`, `google-apps-script.js`):**
   - **No-Email & Mobile Native Phone Alerts ([notificationService.ts](file://web/src/lib/notificationService.ts), [nativeNotifications.ts](file://web/src/lib/nativeNotifications.ts), [PhoneAlertPromptBanner.tsx](file://web/src/components/notifications/PhoneAlertPromptBanner.tsx)):**
     - Removed Apps Script email dispatch (`sendGasEmail`) from task assignments, stage transitions, and 3-hourly reminders; alerts stay strictly In-App + Native Phone/PWA OS notifications (`ServiceWorkerRegistration.showNotification` via `getRegistration()` / `ready` fallback).
     - Auto-enabled native alerts when browser permission is `'granted'` (`localStorage` != `'false'`), deduplicated native alerts across server+client, and added `PhoneAlertPromptBanner` for one-tap mobile notification opt-in when permission is `'default'`.
     - Note: Background OS push while the PWA/browser is **completely closed** requires adding VAPID Web Push or Firebase Cloud Messaging (FCM) push tokens in a future pass; active/backgrounded PWA & open browser tabs trigger native phone alerts automatically via `ServiceWorkerRegistration.showNotification`.
   - **Stage Lifecycle Rules (`todo` Assigned -> `in_progress` In Progress -> `review` Under Review -> `done` Completed):**
     - Stage transitions between active stages (`todo`, `in_progress`, `review`) emit Firestore alerts, emails, and PWA/browser native notifications (plus lead sign-off notifications on `review`).
     - **Once `status === 'done'` (`Completed`), ALL notifications and reminders for that task are suppressed**, `clearTaskNotifications(taskId)` purges Firestore alerts for that task, and client + API filters block any notification tied to a `done` task.
   - **3-Hourly Work Reminders:** Added `lastReminderAt` tracking on `Task` (`types.ts`, `taskMatching.ts`, `firestoreService.ts`), server-side `processThreeHourReminders()` sweep (`/api/notifications` + `/api/notifications/reminders`), and client/PWA 3-hourly recurring slots (`THREE_HOURS_MS = 3 * 60 * 60 * 1000`) inside `generateDeckNotifications` + `dispatchPendingNativeNotifications`.
3. **Prior Work Preserved:** Mobile App vs. Website Portal Uniformity Unification (ADR-036) and 81-part Blender low-poly scrambler showcase.

---

## 📂 2. MODIFIED / CREATED FILES (THIS SESSION)
- **Created:** `web/src/lib/notificationStore.ts`, `web/src/lib/notificationService.ts`, `web/src/lib/nativeNotifications.ts`, `web/src/app/api/notifications/route.ts`, `web/src/app/api/notifications/reminders/route.ts`, `web/src/app/api/tasks/taskRouteHelpers.ts`, `web/src/components/navigation/useDeckNotificationsSync.ts`, `web/src/components/notifications/NotificationItemCard.tsx`
- **Modified:** `web/src/lib/{types,taskMatching,firestoreService,notifications}.ts`, `web/src/app/api/tasks/route.ts`, `web/src/components/Navigation.tsx`, `web/src/components/notifications/NotificationDrawer.tsx`, `web/src/components/dashboard/hooks/{useDashboardData,useDashboardFilters,useDashboardTaskActions}.ts`, `web/src/components/dashboard/layout/DashboardModalsHost.tsx`, `web/src/components/shared/CreateTaskModal.tsx`, `web/public/sw.js`, `web/scripts/google-apps-script.js`

---

## ⚠️ 3. VERIFICATION & DEPLOYMENT NOTES
- `cd web && npx tsc --noEmit` -> **Passed (0 errors)**
- `cd web && npx eslint <all 18 touched/created TS/TSX files>` -> **Passed (0 errors, 0 warnings)**
- `cd web && npm run build` -> **Passed (37/37 static & dynamic routes compiled cleanly in Turbopack)**
- Firestore `task_notifications` write/read/delete roundtrip test -> **Passed**
- `generateDeckNotifications` lifecycle assertions (immediate assignment + 3-hourly reminders across `in_progress`/`review` + full suppression on `done`) -> **Passed**
- `node -c web/scripts/google-apps-script.js` -> **Passed**
- Line-count compliance (ADR-034): Every newly created or modified `.ts`/`.tsx` file under this task is strictly `<= 295` lines (except pre-existing 513-line `firestoreService.ts`, +4 lines added).
- **Important Deploy Note:** Copy/re-deploy updated [google-apps-script.js](file://web/scripts/google-apps-script.js) to your Google Apps Script Web App (`script.google.com`) so Gmail emails for `sendTaskNotification` go live (and optionally add a 3-hour time-driven Apps Script / external trigger calling `https://ridersbay.vercel.app/api/notifications/reminders`).

---

## ⚡ 4. IMMEDIATE NEXT STEPS
- [ ] Deploy the Next.js `web/` app to production (e.g. `cd web && vercel deploy --prod` or push to `main`).
- [ ] Paste & deploy the updated [google-apps-script.js](file://web/scripts/google-apps-script.js) on `script.google.com` to activate Gmail assignment / stage-change / 3-hour reminder emails.
- [ ] Have your friend hard-refresh (or reopen PWA once so `siep-pwa-v3` activates), create a test task assigned to a teammate, confirm it appears live across devices, advance `To Do -> In Progress -> Under Review -> Completed`, and confirm alerts stop upon `Completed`.
