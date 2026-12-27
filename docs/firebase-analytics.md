# Play analytics (Firebase)

Crystalien sends anonymous play events to Google Analytics for Firebase so we can see how hard levels play
across testers. No account, name, email or advertising ID (IDFA) is sent, and there is no tracking prompt.
Firebase only sees a random app-instance id, the device model and OS, and a rough region from the IP address.

## Events

Every level event carries `board`, `level`, `size` (6 to 10), `grade` (1 to 4), `boss` (0 or 1) and `mode`
(`campaign` or `daily`).

| Event | Extra parameters |
| --- | --- |
| `level_start` | none. Sent when the board is on screen, not while it waits under the main menu (from 1.3.1) |
| `level_complete` | `seconds`, `misses`, `hints`, `undos`, `continues` |
| `level_fail` (third miss) | `seconds`, `found` |
| `level_restart` | `found` |
| `hint_used` | `kind` (`eliminate` or `alien`), `found` |
| `streak_continue_ad` | `streak`, `earned` |
| `daily_complete` | `day`, `seconds`, `misses`, `counted`, `streak` |

Level 1's guide sends `tutorial_begin` (the board is on screen), `tutorial_first_touch` (`target` 1 if it was the Red
crystal), `tutorial_tap_twice` (a single tap where a double-tap is needed), `tutorial_step`, `tutorial_skip` and
`tutorial_complete`. Through 1.3.0, `tutorial_begin` and `level_start` fired as soon as the app opened.

Every install carries the user property `install_source`: `tester` (sandbox receipt: TestFlight, and normally App
Review) or `app_store`. Register it once under Custom definitions as a **user-scoped** dimension to filter by it.

Per-tap events (each miss, each find) stay in the on-device playtest log and are not sent.

The code is `src/platform/analytics.ts`, fed from `logEvent` in `src/game/playtest.ts`. It is a no-op in the
browser and in any build made without `VITE_ANALYTICS=1`.

## One-time setup

1. Firebase console > your project > Add app > iOS. Bundle ID `com.cnmbuckstudios.crystalien`, nickname
   Crystalien. App Store ID can be left blank. Make sure Google Analytics is enabled for the project.
2. Download `GoogleService-Info.plist`. Skip the SDK and code steps; they are already in the repo.
3. On a Mac, run `base64 -i GoogleService-Info.plist | pbcopy`.
4. GitHub > cnmbuck1/spacedoku > Settings > Secrets and variables > Actions > New repository secret.
   Name `GOOGLE_SERVICE_INFO_PLIST`, paste as the value.
5. Run the TestFlight workflow. Its "Firebase config" step should say "Analytics on".

The plist is never committed (it is in `ios/.gitignore`). A local Xcode build picks it up if you drop it in
`ios/App/App/` and build the web app with `VITE_ANALYTICS=1 npm run ios:sync`.

## Seeing averages

GA4 only reports custom parameters after they are registered. In Firebase > Analytics > Custom definitions:

- Custom dimensions (event scope): `level`, `size`, `grade`, `boss`, `mode`
- Custom metrics (event scope): `seconds` (unit: seconds), `misses`, `hints`

Then in Google Analytics > Explore, build a free-form report on `level_complete` with `level` or `grade` as rows
and average `seconds` and `misses` as values. New definitions only apply to events from then on, so register
them before testers play. Events show up within about a day; Firebase > DebugView shows them live from a debug build.

## App Store Connect: App Privacy

Data Collection: **Yes, we collect data**. Then pick these three types:

| Data type | Used for | Linked to the user? | Used for tracking? |
| --- | --- | --- | --- |
| Usage Data > Product Interaction | Analytics | No | No |
| Identifiers > Device ID | Analytics | No | No |
| Location > Coarse Location | Analytics | No | No |

Everything else stays unchecked. These match `ios/App/App/PrivacyInfo.xcprivacy`.
