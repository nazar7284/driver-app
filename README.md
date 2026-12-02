# Waybill: driver app (mock)

A mobile app for bus drivers. Drivers log in, see their own jobs by day, open a job, and move it through
**Not started → On the way → Arrived at pickup → In progress → Completed**. Built with Expo (React Native) and TypeScript.
There is no backend: a small in-memory mock server stands in for it.

## Run it

```bash
npm install
npx expo start        # press w for browser, i / a for a simulator, or scan the QR code with Expo Go
npm run typecheck     # tsc
npm test              # unit tests for the domain logic and the reducer
```

**Demo login:** `test.driver@busco.example` or `+48 600 100 014`, password `drive014`.
The login screen has a "Fill in the demo login" link.

**Try the dispatcher flow:** Menu → "Simulate a dispatcher change". The first unfinished job moves 25 minutes later, gets a
different bus, fewer passengers and a note. Open it to see what changed, then tap "I have read the changes".
**Try no signal:** Menu → "Simulate no signal", tap through some statuses, then switch it off. The queued updates are sent.

## What is in it

| Brief | Where |
|---|---|
| 1. Login | `LoginScreen`. Phone or email plus password, validated, checked against the mock server. The session is kept across restarts. |
| 2. My assignments | `AssignmentsScreen`. Today and coming days, grouped by day, ordered by start time. Pull to refresh. |
| 3. Details | `AssignmentDetailScreen`. Start and end time and place, plate, seats, client, passengers, stops with times. |
| 4. Live status | One big button that always names the next action. The last step asks for confirmation. A step can be undone. |

### Extras I added (the "other relevant functions")

- **Dispatcher changes with acknowledgement.** A newer version from the server is diffed against what the driver last saw.
  The changed fields are shown old → new, the job is flagged in the list, and the driver cannot move it forward until they confirm
  they have read it. The confirmation is queued for the server.
- **Offline-first status updates.** Every tap is saved on the phone first and put in an outbox. The outbox is sent when there is
  signal, and events carry ids so the server can ignore duplicates. The UI says "Saved on this phone" and shows "n to send".
- **Undo for a wrong tap**, with confirmation. Undo is recorded as a new status event, so the log stays honest.
- **Call dispatch** and **open pickup in maps.**
- **Notes from dispatch** on a job, a "starts in 25 min / 12 min late" label, and unfinished jobs from earlier days carried over.

## Decisions and trade-offs

- **Time is shown in the operator's offset.** Times are read from the ISO string (`+01:00`), not converted to the phone's zone,
  so a driver sees the same clock the dispatcher wrote. A job ending after midnight shows "+1 day" and is listed on its start day.
- **Who owns what.** Dispatch owns the job details. The driver owns the status. A server update never overwrites the driver's
  progress, and an older server copy (for example after the mock server restarts) is ignored by comparing `updatedAt`.
- **Pure domain layer.** `src/domain` and `src/state/reducer.ts` have no React or React Native imports, so they are tested with
  plain Node. The reducer is idempotent: each status action carries the status it was taken from, so a double tap moves one step.
- **State management** is `useReducer` plus one context. For this size, a store library would add weight without adding clarity.
- **Persistence** is AsyncStorage, written after every change. Corrupt saved data is ignored instead of crashing the app.
- **Sample data is moved to today** (`rebaseToToday`), so the demo is never empty when you open it on a later date.
- **Data changes:** added `dispatcher` (name, phone) beside `driver`, and optional `notes` on an assignment. Everything else is the
  shape from the brief. I added more sample jobs, including one that ends after midnight.
- **Design.** A road-sign look: guide-sign green, white keylines, and a yellow plate for the bus. Barlow Condensed for times and
  headings, Barlow for text. It is dark on purpose for 5 a.m. starts. Tap targets are at least 56 pt and the main button is 72 pt.
- **Navigation** is React Navigation's native stack. The confirm dialogs are custom, because `Alert.alert` does nothing in the browser.

## Left out, and what I would do next

- **A real backend and auth.** Tokens in secure storage, refresh, a push notification when dispatch changes a job.
- **Cancelled or reassigned jobs.** A job that disappears from the server is currently kept as it is. It needs an explicit "cancelled" state.
- **Per-stop progress.** Stops are shown as a list. Marking each stop as reached would help drivers with long itineraries.
- **Background location** to share the bus position with dispatch, and live navigation instead of a maps link.
- **Component and end-to-end tests** (React Native Testing Library, Maestro). Only the logic is tested today.
- **Accessibility pass** with a real screen reader, and a light theme for bright daylight.
- **The one thing I would change first:** the dark theme. It reads well at 5 a.m. but reflects badly in direct sun. I would add a high-contrast light theme and switch automatically with the phone's brightness sensor or time of day, and test it in a real cab. The second change would be replacing 6-second polling with push notifications.
