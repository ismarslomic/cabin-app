# Slomic Smarthytte

[![CI](https://github.com/ismarslomic/cabin-app/actions/workflows/ci.yml/badge.svg)](https://github.com/ismarslomic/cabin-app/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/ismarslomic/cabin-app/graph/badge.svg)](https://codecov.io/gh/ismarslomic/cabin-app)

Slomic Smarthytte: a mobile-first PWA for the cabin. The UI language is Norwegian Bokmål (`nb`). Built with React, TypeScript, Vite and Framework7.

Agents working in this repo should read `CLAUDE.md`; this README explains what each tool is for and why.

## Getting started

Requires Node 26 (see `.nvmrc`) and pnpm. With nvm, global packages are per Node version, so install pnpm once after installing Node 26 (`npm install -g pnpm`).

```sh
nvm use
pnpm install
pnpm dev
```

## Scripts

| Script                     | What it does                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm dev`                 | Start the Vite dev server                                                                            |
| `pnpm build`               | Type-check (`tsc -b`) and build                                                                      |
| `pnpm test`                | Run all tests once (Vitest)                                                                          |
| `pnpm test:watch`          | Run tests in watch mode                                                                              |
| `pnpm test:coverage`       | Run tests with a coverage report (`coverage/`)                                                       |
| `pnpm generate-pwa-assets` | Regenerate PWA icons from `public/favicon.svg`                                                       |
| `pnpm sync-api-spec`       | Download the backend OpenAPI spec (needs `gh`) and regenerate the API types                          |
| `pnpm generate-api`        | Regenerate `src/shared/api/schema.ts` from `openapi/cabin-visits.json`                               |
| `pnpm typecheck`           | Type-check only (`tsc -b`)                                                                           |
| `pnpm lint`                | Run oxlint (type-aware)                                                                              |
| `pnpm format`              | Format all files with oxfmt                                                                          |
| `pnpm format:check`        | Check formatting without writing                                                                     |
| `pnpm check`               | Everything CI would run: format check, lint, build (with type-check), tests. Run before every commit |
| `pnpm preview`             | Serve the production build locally                                                                   |

## Stack

| Tool                                                                                                                                                           | Why                                                                                               | Config                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| [React](https://react.dev/) 19 + [TypeScript](https://www.typescriptlang.org/docs/)                                                                            | UI and types                                                                                      | `tsconfig*.json`                                     |
| [Vite](https://vite.dev/guide/)                                                                                                                                | Dev server and bundler                                                                            | `vite.config.ts`                                     |
| [Framework7](https://framework7.io/react/) + framework7-react                                                                                                  | Mobile UI components (iOS/Material look), router, page transitions                                | `src/app/f7-setup.ts`, `src/app/f7-params.ts`        |
| [lucide-react](https://lucide.dev/guide/packages/lucide-react)                                                                                                 | Icons as React SVG components, tree-shaken per icon                                               | imported where used                                  |
| [date-fns](https://date-fns.org/docs/) + [@date-fns/tz](https://github.com/date-fns/tz)                                                                        | Date arithmetic and Oslo time zone handling (`TZDate`); no hand-written date or DST code          | `src/shared/lib/dates.ts`, `src/shared/lib/times.ts` |
| [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) + [workbox-window](https://developer.chrome.com/docs/workbox)                                             | Web app manifest, service worker (Workbox `generateSW`), offline support, update prompt           | `VitePWA(...)` in `vite.config.ts`                   |
| [@vite-pwa/assets-generator](https://vite-pwa-org.netlify.app/assets-generator/)                                                                               | Generates all PWA icons from one SVG                                                              | `pwa-assets.config.ts`                               |
| [Vitest](https://vitest.dev/guide/) + [jsdom](https://github.com/jsdom/jsdom)                                                                                  | Test runner (shares `vite.config.ts`) and simulated browser DOM                                   | `test` block in `vite.config.ts`                     |
| [@testing-library/react](https://testing-library.com/docs/react-testing-library/intro/) + [`dom`](https://testing-library.com/docs/dom-testing-library/intro/) | Render components and query them like a user would (`dom` is a required peer dependency)          | `src/test/setup.ts`                                  |
| [@testing-library/jest-dom](https://github.com/testing-library/jest-dom)                                                                                       | DOM matchers such as `toBeVisible()` and `toBeInTheDocument()`                                    | `src/test/setup.ts`                                  |
| [@testing-library/user-event](https://testing-library.com/docs/user-event/intro/)                                                                              | Realistic user interaction (`await user.click(...)`)                                              | n/a                                                  |
| [Docker](https://docs.docker.com/) + [nginx](https://nginx.org/en/docs/) (`nginx-unprivileged`)                                                                | Container image that serves the built app as static files, as a non-root user                     | `Dockerfile`, `nginx/`, `docker-compose.yml`         |
| [oxlint](https://oxc.rs/docs/guide/usage/linter)                                                                                                               | Linting                                                                                           | `.oxlintrc.json`                                     |
| [oxlint-tsgolint](https://oxc.rs/docs/guide/usage/linter/type-aware)                                                                                           | Type-aware lint rules for oxlint (e.g. `no-floating-promises`), powered by the TypeScript Go port | `options.typeAware` in `.oxlintrc.json`              |
| [oxfmt](https://oxc.rs/docs/guide/usage/formatter)                                                                                                             | Formatting (Prettier-compatible, Rust)                                                            | `.oxfmtrc.json`                                      |

## Framework7

- `framework7/lite-bundle` is the core for React; `Framework7.use(Framework7React)` registers the integration (`src/app/f7-setup.ts`, imported by `App.tsx`).
- The CSS (`framework7/css/bundle`) is imported in `src/styles/index.css`. The app mounts in `<div id="app">`.
- `src/app/f7-params.ts` holds the app parameters: name, `theme: 'ios'` (the app should look like a native iOS app, with Liquid Glass, on every device), `darkMode: 'auto'` (follows the system), routes and Norwegian texts.
- **Pages and routes.** A page is a component with `<Page>` at the root. Each feature exports its routes from `features/<name>/index.ts` (e.g. `homeRoutes`) and `app/routes.ts` collects them. Use `asyncComponent: () => import(...)` on a route to lazy-load a page.
- **Navigation.** `App.tsx` renders a bottom glass tab bar (`Toolbar tabbar` with a `ToolbarPane`, which the iOS glass styling needs) and one `View` per tab, so each tab keeps its own navigation stack. The tabs are listed in `src/app/tabs.ts`; to add one, add it there and create the feature. A tab can have an `access(role)` rule (Kjøring: `canSeeDriving`, admin and family user): `tabsFor(role)` leaves out a tab whose rule says no, and also while the profile is not loaded yet, so the tab and its `View` exist only once the role is known and a tab the API would answer with 403 never shows up for a moment. A reload on such a tab therefore opens Home. React owns the active tab (state in `App.tsx`): Framework7 toggles `tab-link-active` itself, but React re-renders overwrite it. The tab's root path is reflected in the URL bar with `history.replaceState`, and the matching tab opens on load.
- **Colors.** `src/styles/theme.css` overrides Framework7's CSS variables for light (`:root`) and dark (`.ios.dark`) mode. The dark values come from the design mockup (deep blue-black surfaces, blue primary `#5ea9ff`, green success `#5ed998`); light values are derived from them. Use the variables (`--f7-theme-color`, `--cabin-success`, `--cabin-warning`, `--cabin-muted`, `--cabin-elevated`), never hard-coded colors. Keep the contrast at WCAG AA (4.5:1 for text) when changing a value. The manifest and `index.html` `theme_color` is the dark background (`#090f17`).
- **Glass tokens.** `--cabin-glass-tint` (the share of the page color in the translucent tint) and `--cabin-glass-filter` (the blur) in `src/styles/theme.css` define the glass of pinned bars: the guest picker's pinned block and the navbar of the view switcher pages use them, so the look is defined once. The tint is mixed from `--f7-page-bg-color` where it is used, so it follows light and dark.
- **Reservation state colors.** One color per state of a reservation, used by Home and later Calendar: `--cabin-past` (gray), `--cabin-current` (green, at the cabin now) and `--cabin-upcoming` (blue, next). Use these tokens, not the base colors, for anything that shows a reservation's state.
- **Texts are Norwegian.** Framework7 has no locale files, so built-in texts are set per component through parameters (currently `dialog.buttonOk` and `dialog.buttonCancel`). Add the others (calendar, searchbar, etc.) when a feature uses them.
- Framework7 UI is built from its components (`Page`, `Navbar`, `Block`, `List`, ...); check the [React docs](https://framework7.io/react/) before writing custom UI.

## PWA

- **Manifest and service worker** are generated at build time by `vite-plugin-pwa` (`VitePWA(...)` in `vite.config.ts`). The manifest has the app name, `lang: 'nb'`, `theme_color` `#090f17` (must match the `theme-color` meta in `index.html`) and the icons. Every built file (about 1.5 MB) is precached, so the app works offline.
- **Updates use `registerType: 'prompt'`.** When a new version is deployed, `src/app/UpdatePrompt.tsx` shows a Framework7 toast ("Ny versjon er tilgjengelig" with an **Oppdater** button); the page reloads only when the user taps it, so nobody loses a half-filled form. There is no "works offline" toast: it would not tell the user anything useful. A session-expired toast uses the `toast-warning` class (warning-colored, `--cabin-warning`); the update toast stays neutral because an update is optional. Changing between `prompt` and `autoUpdate` after going to production is painful, so decide deliberately.
- **Icons** come from one source, `public/favicon.svg`: the simplified Slomic symbol (house and wave), drawn light by default and dark in browsers in light mode (`prefers-color-scheme`). Run `pnpm generate-pwa-assets` after editing it; it rewrites the PNGs and `favicon.ico` in `public/`, which are committed. `pwa-assets.config.ts` puts every raster icon on an opaque tile in the app background color `#090f17` (the manifest `theme_color`, so the Android splash screen blends in): iOS fills transparency with black, and a transparent tab icon disappears on one of the light/dark tab bars. Padding is 10% for the Apple icon, the "any" icons and `favicon.ico`, and 30% for the maskable icon (the symbol is wide and must stay inside the 80% safe zone). The full logo, the large title on the Home page, is `public/logo/slomic-full-dark.svg` (listed in `includeAssets`, so it works offline). The logo artwork is generated from a script that is kept outside this repo; the SVGs here are the output.
- **The PWA is off in `pnpm dev`** (`devOptions` is not enabled). To test it, run `pnpm build && pnpm preview`, then open Chrome DevTools > Application: _Manifest_ shows installability, _Service Workers_ shows the worker, and ticking _Offline_ then reloading proves the offline support.
- **`useCredentials: true`** puts `crossorigin="use-credentials"` on the manifest link. Browsers normally fetch the manifest without cookies, so behind Cloudflare Access it would be redirected to the login page and install would fail. It is harmless for same-origin requests, so it also works locally and in the container.
- Installing needs HTTPS in production (localhost is exempt) and the server must serve `manifest.webmanifest` as `application/manifest+json`.
- `virtual:pwa-register/react` is a virtual module; its types come from `vite-plugin-pwa/react` in `tsconfig.app.json`. In tests, mock it (see `UpdatePrompt.test.tsx`); in plain jsdom it registers nothing.

## Backend API

- The backend is `cabin-visits-kotlin`. Its OpenAPI spec is copied to `openapi/cabin-visits.json`; `pnpm sync-api-spec` pulls the latest from GitHub (needs `gh`) and runs `pnpm generate-api`, which writes the TypeScript types to `src/shared/api/schema.ts`. Both files are committed and excluded from oxfmt and oxlint. Commit the spec and the types together.
- The generator runs through `pnpm dlx openapi-typescript@7.13.0`, not as a dependency: it needs the TypeScript JS API, which TypeScript 7 (the Go port) does not have, so `dlx` brings its own TypeScript 5.
- The API is on the **same origin** as the app: the Cloudflare Tunnel routes `/api/*` to the backend behind Access. The code calls relative `/api/...` URLs through `appFetch`, so there is no hostname in the repo, no CORS and no CSP change. For `pnpm dev`, put two values in the git-ignored `.env.local` (never commit them): `API_PROXY_TARGET`, the origin that serves `/api`, and `CF_ACCESS_JWT`, your Cloudflare Access token (the JWT only, the value of the `CF_Authorization` cookie, without the `CF_Authorization=` prefix). Vite then proxies `/api` to the target and sends the token as the `CF_Authorization` cookie, which is how Access recognizes a logged-in browser. Get the token with `cloudflared access login https://<api-host>` followed by `cloudflared access token -app=https://<api-host>` (or copy the `CF_Authorization` cookie from a logged-in browser); it expires with your Access session, so repeat when `/api` calls start failing with "session expired". The proxy exists only in the Vite dev server (`server.proxy`, also used by `vite preview`): `vite build` ignores it, the image is nginx serving static files, and `.dockerignore` keeps `.env*` out of the build context. Without `API_PROXY_TARGET`, `/api` calls fail in dev and the UI shows its error states.
- The profile feature (`features/profile`) reads `GET /api/me` (`MeResponse`) and saves with `PUT /api/me` (`MeUpdate`), which returns the saved `MeResponse`; the store keeps it, so no second request. The user can change only first name, last name, birth year and gender. Email is read-only by design: changing it would affect the Cloudflare Access session and policy, and the backend ignores it on `PUT /api/me`.
- **Optimistic concurrency:** every guest or reservation carries a `version`. A `PUT` or `DELETE` sends the version it read, and `412` (`VERSION_MISMATCH`) means someone changed it since. The profile page then fetches the latest profile, resets the form to it and says so; do the same for future writes (reload, then let the user retry). The UI never sees `version`: the API function takes it as a separate argument.
- The current and next reservation list every linked guest (`LiveGuestStats` with `stayStartDate` and `stayEndDate`), also guests who have not arrived or have already left. The home page dims the avatars of guests whose own stay does not include today.
- `GET /api/reservations` returns the reservations of a window in three groups, as the live stats do (`previousReservations`, `currentReservations`, `nextReservations`, type `ReservationList`); `fetchReservationGroups` returns them as they are and `fetchReservations` flattens them, sorted by start time and then id, for callers that do not care about the state (the booked days of the reservation flow). Every `ReservationResponse` has `startDate`, `endDate`, `remainingNights`, `daysUntil`, `reservationOrder` and `reservationOrderInYear` like the stats, and its guests have non-null `stayStartDate` and `stayEndDate`. The edit draft turns a stay date equal to the reservation's first or last day (`startDate` / `endDate`, UTC dates) into `null` ("with the group"), which is what the request (`ReservationGuestRef`, nullable `fromDate` and `toDate`) expects.
- A `401` (`SessionExpiredError`) reloads the page so Cloudflare Access shows its login, no message. The reload first drops the service worker and caches (an installed PWA would otherwise serve the cached app and fail again in a loop) and is not repeated within 30 seconds of an earlier one; a pull-to-refresh (`AppPage`) always reloads. Without `sessionStorage` (blocked in some privacy modes) there is no guard. Do not call `reloadForLogin()` from a feature: it happens in `handleCommonFailure` (see "Where the code lives" under "User feedback and errors").
- Avatars come from `GET /api/guests/{id}/avatar` through `appFetch` and are shown as blob URLs (`img-src` already allows `blob:`).

## Icons

- Import each icon by name where it is used: `import { House } from 'lucide-react'`. The package is tree-shaken, so only imported icons end up in the bundle (one icon cost about 3 kB raw, 1.5 kB gzipped, including lucide's small runtime). Never `import * as` the package or build icons from a name string, which would pull in everything.
- Icons draw with `currentColor`, so they follow Framework7's text, link and dark-mode colors. Do not hard-code colors.
- Size with the `size` prop (px). Icons are `aria-hidden` by default, which is right for decorative icons. An icon-only button needs an accessible name on the button, e.g. `<Link iconOnly aria-label="Innstillinger"><Settings /></Link>`.
- Framework7's own `<Icon>` (Framework7 Icons or Material Icons fonts) is not used. Lucide is the icon set.
- Browse icons at https://lucide.dev/icons.

## User feedback and errors

Based on Apple's Human Interface Guidelines (Framework7 has no feedback guidance of its own, only component APIs). The API reports errors as `ApiError { code, message }`; the app maps `code` to Norwegian texts and never shows `message`.

### Principles

1. **Show the message where the problem is**, on the smallest surface that fits.
2. **Interrupt only when the user must act.** Modal alerts are for blocking situations and destructive confirmations; everything else is non-modal.
3. **Say what happened and what to do next.** Plain Norwegian, no jargon, no blame, no exclamation marks. End with an action (retry, reload) when there is one.
4. **Keep the user's input.** An error never clears a form; retry must not need retyping.
5. **Recover in place.** Offer "Prøv igjen" next to the error instead of navigating away.
6. **Success is quiet.** The visible state change is the confirmation; no success toast.
7. **Do not rely on color alone**, and announce errors that appear without a focus move (`role="alert"`).
8. **One failure, one message.**
9. **Avoid the error by design.** Do not show features the user is not allowed to use.

### Which component, where

| Situation                                          | Use                                                                                                | Placement                               |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Invalid field                                      | `ListInput` `errorMessage` + `errorMessageForce`                                                   | Under the field                         |
| A page or section fails to load                    | `ErrorState` (muted icon, neutral message, tonal "Prøv igjen"; never red text)                     | Replaces the content                    |
| Save or action fails                               | Inline `Block` with the message                                                                    | Below the form, above the submit button |
| Transient or background failure (network, refresh) | `f7.toast`, `position: 'top'`, `closeTimeout` ~5 s, `closeButton`                                  | Top                                     |
| Destructive confirmation                           | `f7.dialog.confirm` or Action Sheet                                                                | Modal                                   |
| `403` no access                                    | `f7.dialog.alert`, single button                                                                   | Modal                                   |
| `412` version conflict                             | Reload the latest data, then inline `Block` ("Endret av noen andre, vi har hentet nyeste versjon") | Where the user edited                   |
| `401` session expired                              | Reload the page so Cloudflare Access shows the login; no message                                   | n/a                                     |
| Waiting                                            | `Preloader` inline, `Skeleton*` for content                                                        | In place                                |

Not used: `f7.notification` (push-style tone) and Popover (not for phones).

### Where the code lives

- Texts for `ApiError.code` sit in the feature that owns the call (`features/<name>/api/`). Generic ones (network, `401`, `403`, `5xx`) sit in `shared/`.
- Reusable pieces (`ErrorState`, a toast helper with the defaults above) sit in `shared/`.
- **One path for a failed API call.** Never handle `401`, `403` or a network failure in a feature:
  1. The API file calls `ensureOk(response)` (`shared/lib/api-error.ts`), which throws `ApiRequestError { status, code }` for a bad answer. `appFetch` already throws `SessionExpiredError` for `401`.
  2. The caller (a hook or a submit handler) runs `classifyFailure(error)`, which returns `session`, `forbidden`, `network` or `api { status, code }`.
  3. `handleCommonFailure(failure)` (`shared/ui/failure-feedback.ts`) handles the three that look the same everywhere: `session` reloads for login (no message), `forbidden` shows the single-button no-access alert (an optional callback runs when it is dismissed), `network` shows the top toast with the defaults above, only when the caller sets `networkToast` (for something the user started, such as a submit). It returns `true` when it handled the failure (`false` for `session` when the reload loop guard held the reload back). A request that loads what a page shows uses `handleLoadFailure(error)` instead: it does the same and says what to show, `'loading'` while the page reloads for the login, otherwise `'error'` (an `ErrorState` with a retry; also after the no-access alert and when the loop guard held the reload back). Several failures at once show one no-access alert.
  4. Only for `api` does the feature decide: its own `code` to text mapping (`features/<name>/api/`) and where the text goes (inline under the group it belongs to, an `ErrorState`).
     A new common case (for example a new status that always means the same) is added to `classifyFailure` and `handleCommonFailure`, not to a feature.

## Testing

- Test files sit next to the code: `Foo.tsx` and `Foo.test.tsx`.
- Import `describe`, `it` and `expect` from `vitest` explicitly (globals are off).
- Query by role or label (`getByRole`, `getByLabelText`), not by CSS class or test id, unless there is no alternative.
- Use `userEvent.setup()` and `await user.click(...)`, not `fireEvent`.
- `src/test/reservation-list.ts` builds the three-group answer of `GET /api/reservations` for a fetch stub: `reservationList({ next: [...] })`.
- `src/test/vehicle-trips.ts` builds the answer of `GET /api/reservations/vehicle-trips` (`vehicleTrips(year, [visit()])`, with `visit()` and `leg()`). `vehicleTripsResponse(url)` answers that URL with an empty year: a test that mounts the whole app as a family user needs it in its fetch stub, because the Kjøring tab is mounted and loads its trips whatever the test is about.
- `src/test/setup.ts` registers the jest-dom matchers, cleans up after each test and stubs `window.matchMedia` (missing in jsdom, needed by Framework7).
- Framework7 queues a dialog behind one that is still open, so a test that opens an alert (`f7.dialog.alert`, for example the no-access alert) closes it (click "OK") before it ends; a later test in the same file would otherwise never see its own alert. Call `resetFailureFeedback()` in `beforeEach` of a test file that triggers it.
- **Accessible names serve the tests.** The app has about 20 known users and none has accessibility needs, so a name is not a goal in itself: it is how tests find a control by role. When a Framework7 control has no name, first try `aria-label` (it works for example on `Toggle`, where it lands on the wrapping `<label>`) or a real `<label htmlFor>` (`ListInput`), or, in a list row, a `<label slot="title" htmlFor>` with the control in the `after` slot (see `renderTimeInput` in `PeriodSection.tsx`) and check with a test query. Build a custom component only when that provably fails and the missing name would make tests clearly more complex; never assume it fails.
- Render Framework7 trees inside `StrictMode` like `main.tsx` does (see `App.test.tsx`). Framework7 pages render asynchronously, so use `findBy*` queries.
- **Coverage rules** (`codecov.yml`, enforced on every PR): total coverage may drop at most 2 points, and the lines a PR changes must be covered at least 80%. Check with `pnpm test:coverage` before opening a PR. The generated `src/shared/api/schema.ts` is excluded.
- `src/test/setup.test.tsx` is a smoke test of the tooling itself. Keep it so a broken setup is obvious.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`: install with the frozen lockfile, format check, lint, build (with type-check) and tests with coverage. It is the same as `pnpm check`, with coverage on, followed by an upload of `coverage/lcov.info` to [Codecov](https://codecov.io/gh/ismarslomic/cabin-app) (the `CODECOV_TOKEN` repository secret; a failed upload fails the build). Node comes from `.nvmrc` and the pnpm version from `packageManager` in `package.json`, so CI and your machine use the same versions. `codecov.yml` sets the pull request checks: total coverage may drop at most 2 points, and the lines changed in a PR must be covered at least 80%. Coverage settings are in the `test.coverage` block of `vite.config.ts`: Vitest 5 only reports files that tests import unless `include` is set, and it excludes nothing by default, so tests, test setup, `main.tsx` and the generated `schema.ts` are excluded explicitly.

## Docker

The app is deployed as a container on a Raspberry Pi 5 (`linux/arm64`, a single architecture on purpose).

- **`Dockerfile`:** two stages. A Node stage runs `pnpm build`; the final stage is `nginxinc/nginx-unprivileged` serving `dist/` on port **8080** as a non-root user. Both base images are pinned by **exact version and digest** (`node:26.13.0-alpine@sha256:…`), so a rebuild never silently picks up a different Node, nginx or Alpine. Updates are proposed by Dependabot and verified by CI; to bump by hand, pull the new tag and copy the digest it prints. The Node version must equal `.nvmrc` exactly; CI fails if they differ, so the Node that CI tests is the Node that ships. When Dependabot bumps the Dockerfile, bump `.nvmrc` (and `@types/node`) in the same PR. The Node image has no corepack, so pnpm is installed with npm using the version from `packageManager`.
- **`nginx/default.conf`:** exists because a PWA needs specific headers. `sw.js`, the Workbox runtime, `manifest.webmanifest` and the HTML are `no-cache`, otherwise users get stuck on an old version. Hashed files in `/assets/` are cached for a year (`immutable`, success responses only). `manifest.webmanifest` is served as `application/manifest+json`. Unknown paths fall back to `index.html`. `/healthz` is used by the container health check.
- **Hardening:**
  - nginx runs as a non-root user, hides its version (`server_tokens off`) and sends security headers from `nginx/security-headers.conf`: `nosniff`, `Referrer-Policy`, `X-Frame-Options`, a `Permissions-Policy` that denies camera, microphone, location, payment and USB (to use one, allow it for the app's own origin by changing that one directive, e.g. `geolocation=(self)`, instead of removing the header), and a **Content-Security-Policy** that only allows the app's own origin (`style-src` also allows inline styles because Framework7 sets them). **When the app starts calling an external API or loading images or fonts from another origin, add that origin to `connect-src`, `img-src` or `font-src`**, otherwise the browser blocks it. Every nginx `location` that uses `add_header` must include the snippet, because `add_header` is not inherited.
  - `docker-compose.yml` runs the container with a read-only filesystem, all capabilities dropped, `no-new-privileges` and `unless-stopped`.
  - HSTS is not set here: the container only speaks HTTP, and HTTPS is handled by Cloudflare, so enable HSTS in the Cloudflare dashboard if you want it.
- **No host port.** The container is only reachable from other containers on the external Docker network `cabin-visits-shared`, which the Cloudflare Tunnel container is also on. In the tunnel's public hostname settings, set the service to `http://cabin-app:8080` (Docker resolves the container name on that network). The network must already exist; `docker-compose.yml` does not create it.
- **HTTPS** is terminated by the Cloudflare Tunnel. The service worker and PWA install only work over HTTPS (or `localhost`), so always open the app through the tunnel address.
- **Authentication** is [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) in front of the tunnel hostname, configured in Cloudflare, not in this repo. The app itself has no login, so never expose the container another way.

Try the image locally (it publishes a port, unlike `docker-compose.yml`):

```sh
docker build -t cabin-app .
docker run --rm -p 8080:8080 cabin-app     # http://localhost:8080
```

`docker-compose.yml` is the file that runs on the Pi, copied as it is; the Pi does not need this repository. It never builds anything, it pulls `ghcr.io/ismarslomic/cabin-app` from the registry. It also carries [Diun](https://crazymax.dev/diun/) labels, so Diun notifies you when a new release `X.Y.Z` is published. To deploy a release, change the image tag in the file (in the repo and on the Pi) and run `docker compose pull && docker compose up -d`.

## Releasing the Docker image

`.github/workflows/docker.yml` builds the image on a **native arm64 runner** (`ubuntu-24.04-arm`, no emulation, since the Pi 5 is arm64) and scans it with [Trivy](https://trivy.dev/):

- **Pull requests and pushes to `main`:** build and scan only. Nothing is published, so the Pi can never pick up a half-finished change.
- **A GitHub Release is published:** build, scan, then push to `ghcr.io/ismarslomic/cabin-app`. The scan runs _before_ the push, so a vulnerable image never reaches the registry.
- **The scan fails the build** on any HIGH or CRITICAL vulnerability that has a fix available (OS packages and libraries). Unfixed ones are ignored because nobody can act on them. Read the table in the log of the failed step. The usual fix is to update the base image (see _Updating dependencies_); do not lower the severity or add ignores without a comment explaining why. The Trivy action is pinned to a commit rather than a tag, because it is a third-party security tool and tags can be moved.
- **The final image is patched at build time.** The pinned nginx base image is a snapshot, so the `Dockerfile` runs `apk upgrade` to install Alpine security fixes released since, and removes `curl`/`libcurl`, which nothing uses (the health check uses `wget`). The first scan found fixable HIGH/CRITICAL issues in `brotli-libs` and `curl` that way. The base image stays pinned by digest; only OS fixes are pulled in, which is why two builds of the same commit can differ slightly.

### Tags

The tag is the release tag without the `v`, plus shorter forms. The compose file uses the exact one; the shorter ones exist so you can follow a minor or major version without ever getting a breaking change:

| Release                     | Image tags                                                                       |
| --------------------------- | -------------------------------------------------------------------------------- |
| `v1.4.2`                    | `1.4.2`, `1.4`, `1`, `latest`                                                    |
| `v0.1.0`                    | `0.1.0`, `0.1`, `latest` (there is no `0` tag: `0.x` makes no stability promise) |
| `v1.5.0-rc.1` (pre-release) | `1.5.0-rc.1` only                                                                |

### Making a release

```sh
gh release create v0.2.0 --target main --title v0.2.0 --generate-notes
```

(or use the GitHub UI; add `--prerelease` for a release candidate). The tag must be `v` plus a semantic version. Releases created by a workflow with the default `GITHUB_TOKEN` do not trigger other workflows, so create them yourself or with a personal access token. Versioning: patch for fixes, minor for features, major for anything that needs action on the Pi (a changed compose file, network or tunnel setup). Stay on `0.x` until the first real feature runs on the Pi, then release `1.0.0`.

The Pi pins an **exact** version in `docker-compose.yml`, so nothing changes until you decide it should. To roll back, put the older version in the image tag and run `docker compose up -d` again. If you would rather follow every release of a major version automatically, use the `1` tag instead of `1.4.2`. Diun reports only exact `X.Y.Z` tags either way.

The image is **public** in GHCR, so the Pi pulls it without logging in (checked for `v0.1.0` with an anonymous token). If `docker pull` ever says `unauthorized`, open the package's settings on GitHub (profile > Packages > `cabin-app` > Package settings) and check the visibility.

In the registry you will see two entries per tag: `linux/arm64` (the image) and `unknown/unknown`, which is the build provenance attestation, not a second platform.

### Normal start-up log lines

The nginx base image runs some start-up scripts, and `docker compose logs` shows one line that looks like a problem but is not: `10-listen-on-ipv6-by-default.sh: info: can not modify /etc/nginx/conf.d/default.conf (read-only file system?)`. The container is read-only on purpose and our own config already says what to listen on (IPv4, port 8080), so there is nothing to change. nginx starts one worker per CPU core (four on the Pi 5).

## Updating dependencies

Dependabot opens pull requests for updates (next section); updating by hand follows the same steps, so this chapter is also the checklist for reviewing those PRs. One kind of update per commit, so a regression is easy to bisect and revert.

### Dependabot

`.github/dependabot.yml` checks **npm (pnpm), Docker base images and GitHub Actions** every Monday at 06:00 (Oslo time) and opens pull requests titled `chore(deps): bump …`. CI and the Docker workflow run on each PR. _Security_ updates and vulnerability alerts are separate repository settings (enabled), not part of that file, and they ignore the cooldown below.

- **Groups.** Packages that must move together, major versions included, arrive as one PR: `framework7`, `react`, `vitest`, `oxc`, `testing-library`, `pwa` and `vite` (see the table below for what is in each). Everything else is one `minor-and-patch` PR per week; other major updates arrive as one PR each so you can read their release notes. All GitHub Actions minor and patch updates are one PR.
- **Ignored on purpose.** `@types/node` majors (they follow Node, see _Node_ below), and major versions of the `node` and `nginx-unprivileged` images (a deliberate upgrade, see _Node_ and _Docker base images_).
- **Cooldown.** A new release waits 3 days (7 days for an npm major) before Dependabot proposes it, so a broken or compromised release has time to be pulled. pnpm has its own, separate release-age setting (see step 1 below).
- **No PR is normal.** The first run, on 2026-10-30, opened none: everything was current, and `lucide-react` 1.64.0 was still inside its cooldown.

Reviewing a PR: read the release notes in the PR description, check that CI and the Docker scan are green, then follow the checklist below for what the group needs (for example the visual check for `framework7`, `vite` and `pwa`). To test locally: `gh pr checkout <number>`, `pnpm install`, `pnpm check`. You can steer Dependabot from a PR comment: `@dependabot rebase`, `@dependabot recreate`, or `@dependabot ignore this major version`.

- **A `node` image PR fails CI on purpose.** The check "Dockerfile Node version matches .nvmrc" fails until `.nvmrc` has the same version. Check out the PR branch, put the new version in `.nvmrc`, commit and push to the branch; then CI passes. For a Node _major_, follow _Node_ below instead.
- **Check the Docker diff.** The base images are pinned by tag and digest. Dependabot should change both in the same `FROM` line; if only one changed, fix it by hand.
- **Merging is not releasing.** Dependency updates only reach the Pi when you make a release (see _Releasing the Docker image_) and bump the tag in `docker-compose.yml`.

### npm packages

1. **See what is outdated:** `pnpm outdated`. An empty result means nothing newer is on offer. Very new releases can be held back by pnpm's supply-chain settings (see `minimumReleaseAge` in the [pnpm settings](https://pnpm.io/settings)): while writing this, lucide-react 1.64.0, published about 16 hours earlier, was not offered while 1.63.0 was. If an expected version is missing, check its publish date with `pnpm view <package> time.<version>` and try again later.
2. **Update.** Patch and minor versions within the `^` ranges: `pnpm update`. Major versions: `pnpm update --interactive --latest` (pick packages, ranges in `package.json` are rewritten), or name them: `pnpm update <package> <package> --latest`.
3. **Read the release notes** of anything that jumped a major version, before running the checks.
4. **Run `pnpm check`** (format check, lint, build with type-check, tests). If it only complains about formatting after an oxfmt update, run `pnpm format` and commit that on its own, as a formatting-only commit.
5. **Look at the app** if a UI, PWA or build package changed: `pnpm build && pnpm preview`, then open it and check the home page in light and dark mode, and in DevTools > Application that the service worker activates and the app still works when _Offline_ is ticked. The Docker workflow builds and scans the image on every push but does not run it, so for Framework7, Vite or PWA updates also build and run it as described under _Docker base images_, step 4.
6. **Commit `package.json` and `pnpm-lock.yaml` together.**

Packages that must move together, or need extra care:

| Package(s)                                                  | Rule                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `framework7` + `framework7-react`                           | Always the same version. Read the [Framework7 release notes](https://github.com/framework7io/framework7/releases) and migration guide: parameter names, CSS classes and the `framework7/lite-bundle` import path have changed between majors. After updating, check the UI visually (iOS and Material look, dark mode), that routing and the toast still work, and the bundle sizes in the build output. |
| `vitest` + `@vitest/coverage-v8`                            | Exactly the same version, or Vitest refuses to run coverage. `pnpm update vitest @vitest/coverage-v8 --latest`. Check the peer ranges of `jsdom` and Vite (`pnpm view vitest peerDependencies`).                                                                                                                                                                                                         |
| `oxlint` + `oxlint-tsgolint` + `oxfmt`                      | Update together. A new oxlint can need a newer `oxlint-tsgolint` (and the TypeScript Go port it follows); a new oxfmt can reformat files, and `README.md` and `package.json` count too.                                                                                                                                                                                                                  |
| `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `vitest` | Before a Vite major, check that the others declare support: `pnpm view vite-plugin-pwa peerDependencies` and the same for `vitest`. Update Vite last.                                                                                                                                                                                                                                                    |
| `vite-plugin-pwa` + `workbox-window`                        | `workbox-window` must satisfy the plugin's peer range (`pnpm view vite-plugin-pwa peerDependencies`). After updating, check the `precache` line in the build output and the offline test above.                                                                                                                                                                                                          |
| `@vite-pwa/assets-generator`                                | Only matters when you regenerate icons (`pnpm generate-pwa-assets`); if the output changes, review the PNGs before committing.                                                                                                                                                                                                                                                                           |
| `react`, `react-dom`, `@types/react`, `@types/react-dom`    | Together. `framework7-react` and Testing Library declare which React versions they support.                                                                                                                                                                                                                                                                                                              |
| `@testing-library/react`                                    | Needs `@testing-library/dom` as a peer: keep both.                                                                                                                                                                                                                                                                                                                                                       |
| `typescript`                                                | A major update can change `tsc -b` results and the type-aware lint rules; run `pnpm check` and read the errors rather than silencing them.                                                                                                                                                                                                                                                               |
| `@types/node`                                               | Follows the Node version, not the newest release: see Node below.                                                                                                                                                                                                                                                                                                                                        |
| `lucide-react`                                              | Icons can be renamed or removed in a major; the build and type-check catch every import.                                                                                                                                                                                                                                                                                                                 |

### pnpm

Change `packageManager` in `package.json` to `pnpm@<version>`. CI (`pnpm/action-setup`) and the Dockerfile read it from there. Install the same version locally with `npm install -g pnpm@<version>` (under the right Node version, since global packages are per Node version), then `pnpm install` and `pnpm check`. Commit any lockfile change with it.

### Node

Node is pinned in three places that must agree, and CI fails if `.nvmrc` and the `Dockerfile` differ:

1. `nvm install <version>`, then write that exact version in `.nvmrc`.
2. Update the Node base image in the `Dockerfile`: tag and digest together (see below), using the same version.
3. For a new **major**, also update `@types/node` (`pnpm add -D @types/node@^<major>`), `engines.node` in `package.json`, and the Node mentions in this README. Check each tool still declares support (`pnpm view <package> engines`).
4. `nvm use`, reinstall pnpm for this Node (`npm install -g pnpm`), then `pnpm install` and `pnpm check`. Build and run the Docker image too.

### Docker base images (version and digest)

Both base images in the `Dockerfile` are pinned as `name:version@sha256:digest`. Docker uses the digest and ignores the tag when both are present, so **change the tag and the digest together**, otherwise the tag no longer tells the truth about what runs.

1. **Pick the new version tag**, e.g. `node:26.13.1-alpine` or `nginxinc/nginx-unprivileged:1.31.8-alpine` (Docker Hub tags page of the image). Stay on the same major (and, for nginx, the same minor line unless you have read the release notes).
2. **Get its digest:** `docker buildx imagetools inspect node:26.13.1-alpine` and copy the top `Digest:` line. It is the digest of the multi-architecture index, which is the one to use (it also works on the Pi's arm64). `docker pull <image>` prints the same `Digest:`.
3. **Edit the `FROM` line**: new tag and new digest. For Node, also update `.nvmrc` to the same version.
4. **Build and run it** with the same flags as `docker-compose.yml`, and look at what nginx serves:

   ```sh
   docker build -t cabin-app:local .
   docker run -d --name cabin-app-test -p 8080:8080 --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges cabin-app:local
   docker ps --filter name=cabin-app-test        # wait until it says (healthy)
   curl -sI http://localhost:8080/               # CSP, no-cache and security headers present, Server: nginx without a version
   curl -sI http://localhost:8080/sw.js          # Cache-Control: no-cache
   docker rm -f cabin-app-test
   ```

   Then open `http://localhost:8080` and confirm in DevTools that there are no CSP errors in the console, the service worker activates and the app works with _Offline_ ticked. For an nginx update, read its release notes for changes that affect `nginx/default.conf`.

5. **Run `pnpm check`**, commit the `Dockerfile` (and `.nvmrc`) and push. CI checks that the Node versions agree, and the Docker workflow scans the new image with Trivy. If the new base already contains the fixes that the `apk upgrade` line installs, leave that line in anyway: it keeps releases current.
6. To go back, revert the commit: the old digest is still in git history.

### GitHub Actions

The versions in `.github/workflows/*.yml` (`actions/checkout@v7` and so on) are major tags. To update, change the major, read that action's release notes for breaking input changes, push and watch the run succeed.

## GitHub repository setup

Some settings live on GitHub, not in files. This is what is configured, so you can recreate it:

- **Branch ruleset on `main`**, versioned in `.github/rulesets/main.json`: `main` cannot be deleted or force-pushed, and the status checks `check` (CI) and `image` (Docker workflow) must pass. These are the job names in the workflows; renaming a job means updating the ruleset. Repository admins (you) are allowed to bypass it, so direct pushes to `main` still work; it is Dependabot and other pull requests that cannot merge until both checks are green. Apply or reapply it with `gh api -X POST repos/ismarslomic/cabin-app/rulesets --input .github/rulesets/main.json` (to change an existing one, `PUT` to `rulesets/<id>` instead).
- **Merged branches are deleted automatically.**
- **Security:** Dependabot alerts and security updates, private vulnerability reporting (the channel `SECURITY.md` points to), and secret scanning with push protection are enabled.
- **Codecov:** the Codecov GitHub app is installed and the `CODECOV_TOKEN` Actions secret is set. Dependabot pull requests skip the upload because Dependabot runs do not get Actions secrets.
- **Package:** the `cabin-app` GHCR package is public.

Community files: `LICENSE` (MIT), `SECURITY.md`, a pull request template and `CODEOWNERS` are in the repo. A `CONTRIBUTING.md`, a code of conduct and issue templates are left out on purpose: this is a personal project, and `README.md` and `CLAUDE.md` already explain how to work in it. Add them if you ever invite contributors; GitHub's community-standards percentage is below 100% because of that.

## Editor setup (IntelliJ IDEA)

1. Install the [Oxc plugin](https://plugins.jetbrains.com/plugin/27061-oxc) (Settings > Plugins > Marketplace > "Oxc"). It runs the project's own `oxfmt` and `oxlint`, so run `pnpm install` first.
2. In the plugin's settings (search for "Oxfmt" and "Oxlint" in Settings), enable formatting on save, and optionally fix-on-save for lint.

Only `.idea/externalDependencies.xml` is committed (it was force-added with `git add -f`, because a global gitignore may exclude `.idea/`). It marks the Oxc plugin as required, so IntelliJ prompts to install it when the project is opened. The format-on-save settings themselves are per machine (not stored in `.idea/`), and `pnpm format:check` is the source of truth.

## Folder structure

Code is grouped by **feature**, not by technical layer.

```
src/
├── main.tsx      # entry point
├── app/          # app shell and wiring only (App, Framework7 params and setup, routes)
├── features/     # one folder per feature: pages, components, hooks, api, tests
├── shared/       # everything feature-agnostic: lib/ (helpers), ui/ (components), api/ (generated types)
└── styles/       # global and theme styling only
```

Rules:

1. A feature owns its pages, components, hooks, API calls and tests.
2. Features import from `shared/`, never from another feature's internals (use its `index.ts`).
3. Generic helpers go in `shared/lib/` as soon as they are written, even if one feature uses them today (could another feature use it unchanged? then it is generic). Domain code stays in its feature. Before writing a helper, look in `shared/lib/` and reuse or extend the file for that topic; a new helper gets a test and a JSDoc `@example`.
4. `app/` only wires things together; features never import from `app/`.
5. Tests sit next to the code they test.

**Format numbers, units, dates and lists with `Intl` and `date-fns`, never by hand.** `Intl.NumberFormat('nb-NO', ...)` handles decimal comma, grouping (`useGrouping: 'always'` also groups four-digit numbers), fraction digits and units (`style: 'unit'`, e.g. `kilometer-per-hour`); the output uses a no-break space (U+00A0) as group separator. Do not write regexes, `toFixed`, `split` or string concatenation to format a number, and keep one cached formatter per format at module level in `shared/lib/`. Hand-written code is only for what `Intl` cannot do: `formatDuration` formats each part with `Intl.NumberFormat` units and only splits the minutes and joins the parts (`Intl.DurationFormat` and `Intl.ListFormat` put a comma between them, `date-fns` `formatDuration` writes "7 timer 34 minutter").

What is in `shared/lib/` (check here first, extend rather than duplicate):

| File              | What it is for                                                                                                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `dates.ts`        | Plain `yyyy-MM-dd` dates: arithmetic, ISO weekday, nights, `isDateWithin`, `monthWindow`, `monthName`, `formatMonthYear`, `isSameMonth`, `todayInOslo`, `currentYearInOslo`, `formatDate`/`formatDateRange`                                                  |
| `times.ts`        | Times of day (`HH:mm`) in Oslo time: `osloToInstant` (UTC instant for the API), `instantToOslo`, `formatInstantRange` ("fre 4. des. 09:20–09:53": the date once for a period within one Oslo day, both dates across midnight), `isTimeOfDay`, `isTimeBefore` |
| `numbers.ts`      | `isNumber`: is a string exactly the way JavaScript writes a number                                                                                                                                                                                           |
| `distance.ts`     | `formatKm` (whole km), `formatKmDecimalUnit` (one decimal and unit, "427,8 km"), `formatSpeedKmh` ("54,5 km/t"); built on `Intl.NumberFormat`                                                                                                                |
| `duration.ts`     | `formatDuration`: minutes as "7 t 34 min", "1 t", "45 min"                                                                                                                                                                                                   |
| `http.ts`         | `appFetch`, `SessionExpiredError`, `reloadForLogin`, `signInAgain`, `runUserAction`: every HTTP request goes through it                                                                                                                                      |
| `api-error.ts`    | `ApiRequestError`, `ensureOk`, `classifyFailure`, `hasApiStatus`, `readApiErrorCode`: how a failed API call is read (never `ApiError.message`)                                                                                                               |
| `invalidation.ts` | `invalidate(topic)`, `useInvalidation(topic)`, `useOnInvalidation(topic, refetch)`: a counter per topic that says "this data changed somewhere", so a mounted page on another tab refetches (see "Data shared between tabs")                                 |
| `app-refresh.ts`  | Registers and runs what a pull-to-refresh does                                                                                                                                                                                                               |

`shared/ui/` holds feature-agnostic components (`AppPage`, `ErrorState`, `Placeholder`, `ViewSwitcher` (the segmented control in the navbar; controlled: the page passes `options`, `value` and `onChange` and decides what each option shows; its `ViewSwitcher.css` gives every navbar that holds it a glass backdrop that also covers the switcher, so cards scrolling under it do not show through), `YearStepper` (the year with back and forward arrows; forward stops at `maxYear`; Kjøring uses it), `state-card.css` (the stylesheet of a reservation or visit card: the state dot, name and number in `--state-color`, set by `state-card-current`, `-next` or `-past`; used by the reservation card and the Kjøring visit row), `StatGrid` (an inset grid of stat cards, icon, value and label, in 2 or 3 columns; Home's year stats and Kjøring use it), `chips.css` (the `.chips` and `.chip` pills for values on a list row), `ModalNavbar` (the close X or, for a pushed page, Framework7's own back link (`leading="back"`), the title and the tinted check; the reservation flow and the profile edit page use it) and `ModalHeader` (the same for a sheet, which has no navbar); use them, do not build a new one, `failure-feedback.ts` with `handleCommonFailure`, and `day-picker.ts` with `openDayPicker`, a one-day calendar sheet). Keep this table in step with the folder when you add a file.

The `@/` alias maps to `src/` (`vite.config.ts` and `tsconfig.app.json`), e.g. `import App from '@/app/App.tsx'`.

## Gotchas and decisions

- **Data shared between tabs (invalidation).** Framework7 keeps every tab's page mounted, so a page that loads its data once never sees a change made from another tab (for example Home after a reservation was deleted in Kalender > Liste). The pattern, which every feature that shows data another tab can change must follow:
  1. **Who changes the data tells the app.** The code that changes it (the API function, after `ensureOk`; a popup for a case the API cannot see, such as "gone") calls the feature's `notify<Things>Changed()`, a named wrapper around `invalidate('<topic>')` from `shared/lib/invalidation.ts`. The topic string lives only in that feature file (`features/reservations/api/reservations-changed.ts` for reservations); no page types it.
  2. **Who shows the data listens.** A page's data hook passes its silent reload (no loading state) to the feature's `useOn<Things>Changed(reload)`, exported through the feature's `index.ts` (`useOnReservationsChanged`; used by `useHomeStats`, `useReservationGroups` and `useVehicleTrips`). It runs on a change made after the page mounted, never on mount.
  3. **Pages do not reload from their own popup callbacks.** The signal already covers a change made on the same page, so a page leaves out `onChanged` and `onCreated` (the popups keep them as optional hooks for a caller that needs to react to a change for another reason, such as closing something); a reload there would fetch twice. Pull-to-refresh and the retry button keep their own `reload`.
  4. **The data hook guards against late answers.** It numbers its requests and ignores an answer that is older than a newer one or that comes after it unmounted or was disabled, a failed one too (no login reload, toast or alert for a request nobody waits for; `useReservationGroups` and `useHomeStats` show how), because a signal can fire while an earlier fetch is still in flight.
  5. A view that is not shown fetches nothing (the hook is `enabled` only while shown, as in the Kalender views) and gets fresh data when it is shown again.
  6. A new kind of data (a new topic) gets its own `<feature>-changed.ts` with the same two functions, and a test that the change calls `notify…` once on success and not on failure. Tests of the pages that show the data check the refetch on the signal.
- **Kjøring (vehicle trips).** `GET /api/reservations/vehicle-trips?year=` gives the visits of a year that have trips, with the totals of the year. The API has no endpoint per visit, so the visit page (`/kjoring/:year/:id/`) reads the visit from the same answer: the answers are kept per year in a small store (`features/driving/api/vehicle-trips-store.ts`), and `useVehicleTrips(year)` loads into it, drops the other years (another year always starts from the skeleton), keeps the old answer on show while a reload runs or when a reload fails (a network failure then gives the top toast, since there is no error screen to tell it), and reloads silently on `useOnReservationsChanged` (the server clears the trips of a reservation that is edited, so the visit page says "Fant ikke besøket" when its visit is gone). The year stats are six cards in 3 columns x 2 rows (`DrivingPage.css` shrinks the values so "188 t 57 min" stays on one line): visits, trips, km, driving time and the average drive to and from the cabin (`avgToCabinMinutes` and `avgFromCabinMinutes` of the summary, a dash when the API gives null). Each visit row colors a drive to or from the cabin that is clearly shorter (green, `drive-faster`) or longer (amber, `drive-slower`) than that average (`driveTone`; "clearly" is 10 minutes or more away, in minutes and not a share of the average, because a driver feels the minutes and every drive goes to the same cabin), and the visit page adds a "Mot snittet" line to each journey group (`averageComparison`, the `averageMinutes` prop of `TripGroup`), whose header colors the driving time with the same rule (`drive-faster` and `drive-slower` in `drive-tone.css`). The year is the UTC year of the visit's start date (the API's definition); rows show Oslo dates from the instants. The groups use Framework7's accordion components (`Accordion`, `AccordionItem`, `AccordionToggle`, `AccordionContent`) inside an inset `Block`; all three groups start collapsed; the header of Til hytta and Hjem fra hytta reads "Oslo 15:07 → Ullsåk 18:26" under the title (city and time at each end; the title has the `LogIn` or `LogOut` icon of the list before it) with the driving time of the group, as the API gives it, at the end (colored like the list, and a marked time has how far it is from the average beneath it, e.g. "−11 min"; the distance is in the summary card and in the open group; a group without legs shows the distance there), so it can be read without opening. Figures (distance, driving time, speed) on a row, on the visit summary and on a leg are `IconStats`: an icon before each figure, no separator. The header of På hytta has no cities, so it shows the distance under the title and the number of trips at the end, like a row of the list. The page has no navbar and no heading: the year stepper is first, and `DrivingPage.css` adds the top safe-area padding a navbar would have given. A visit's total minutes can differ by one from the sum of its groups (the server rounds once): show the numbers as given. A list row shows the km of the visit and, separately, the driving time to and from the cabin (`visitRowStats`, each with an icon: route, log-in, log-out; no separator); the drives at the cabin are not on the row. A visit row and the summary card of the visit page share one header (`VisitHeading`, with `visitState`): the state dot and title (Tidligere, Gjeldende or Neste besøk) in the state colors of `shared/ui/state-card.css`, and the number of the visit in the year. No addresses, coordinates or map are shown (personal data). The tab is for admin and family user only (see "Navigation"). In a `List`, rows must be `ListItem` elements as direct children: `renderVisitRow` is a function, not a component, for that reason.
- **Dates and time zones:** the API takes UTC instants, the app talks Oslo time. Dates are plain `yyyy-MM-dd` strings; all date arithmetic, how dates are written (`formatDate`, `formatDateRange`: weekday, day, month from date-fns `nb`, the year only when it is not the current year, and in a range inside one year outside the current one, written once after the end date; `formatMonthYear` for headings always writes the year) and "today" (`todayInOslo()`, never the device's date) live in `src/shared/lib/dates.ts`, built on date-fns and `@date-fns/tz`. The Oslo-time-of-day to UTC conversion is in `src/shared/lib/times.ts`; the times a reservation may have (defaults, the 02:00 minimum) are in `src/features/reservations/lib/times.ts`. Times of day are limited to 02:00-23:59 so the Oslo date and the UTC date of an instant are always the same day (the API reads the UTC date as the first and last day of a stay). The exception is an edited legacy reservation: a stored time before 02:00 (or seconds in the instant) is shown and sent back as it is while the period is unchanged (`buildUpdateRequest` reuses the loaded instants and guest dates; `periodIssueText` is given `unchangedFrom` and skips the range rules and the time-of-day rule). `instantToOslo` drops seconds, so `osloToInstant(instantToOslo(x))` need not give `x` back: never rebuild an instant that the user did not change. An edit that changes any date or time rebuilds the instants and the server clears check-in, check-out and trips (the editor says so when there are any).
- **Language:** Norwegian Bokmål (`nb`) is set in three places: `lang="nb"` in `index.html`, `lang: 'nb'` in the PWA manifest, and the Framework7 texts in `f7-params.ts`.
- **oxfmt config:** `semi: false` and `singleQuote: true` differ from oxfmt's defaults (semicolons, double quotes); they match the code style the project started with. oxfmt also formats Markdown and JSON, so `pnpm format` touches `README.md` and `package.json` too.
- **Node 26:** LTS since 2026-10-28 and supported by every tool in the stack. Pinned to an exact version in `.nvmrc` (and `engines` requires 26+). `nvm use` needs that exact version installed; `nvm install` fetches it. Bump `@types/node` together with Node: types should match the Node version in use, not the newest release.
- **Bundle size:** `framework7/lite-bundle` includes every Framework7 component, so production JS is about 1 MB (278 kB gzipped) and the Framework7 CSS about 500 kB (73 kB gzipped). That is fine for a PWA cached after the first visit (each file is under Workbox's 2 MiB precache limit). Framework7's custom build / lazy modules can shrink both if first-load time ever matters.
- **Viewport:** the Framework7 docs suggest `maximum-scale=1, user-scalable=no`; we keep pinch-zoom enabled for accessibility and use `width=device-width, initial-scale=1, viewport-fit=cover`.
- **Routing:** the router uses in-memory history; only the tab root paths (`/kalender/`, ...) are written to the URL bar by `App.tsx`. Full URLs for pages inside a tab (`browserHistory`) need the server and service worker to fall back to `index.html`; the generated worker already does (`navigateFallback`), so it can be switched on when deep links matter.
- **No `robots.txt`:** the PWA docs list one among the minimal requirements, but this is a private family app that does not need to be crawled.
- **Cloudflare Access and AJAX:** when an Access session expires, requests from the page get a redirect to the Cloudflare login, which the browser reports as a CORS error. Cloudflare's [session management docs](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/#ajax) say to send `X-Requested-With: XMLHttpRequest` on AJAX requests to get a clear `401` instead. That is a request header, so it is set by the app's code, not by nginx. The shared helper `appFetch` in `src/shared/lib/http.ts` adds the header and throws `SessionExpiredError` on `401`; send every request through it.

- **New reservation flow** (`features/reservations/`): "Reserver ny" on Home opens `NewReservationPopup` (exported through `features/reservations/index.ts`, with `useCanReserve`, which hides the button for a guest user and until the profile is loaded). It is one scrolling Framework7 `Popup` page (the period, then the guests, like the iOS Calendar's new-event screen) with a draft in React state, a nested guest sheet and a nested guest popup. The reservation and guest API is in `api/`, the rules (period, times, guests, draft) in `lib/`. The flow is mounted only while open, so every opening starts fresh. Both flows share `ReservationForm` (the page: period, guests, picker, cancel confirm, submit guards); `NewReservationPopup` and `EditReservationPopup` are thin wrappers that load the data and own the request. `EditReservationPopup` (also exported; props `opened`, `reservationId`, `onChanged('saved' | 'deleted' | 'gone')`, `onClose`) edits and deletes any reservation by id for admin and family user (`canEditReservation`, `useCanEditReservation`): it always loads the reservation by `GET /api/reservations/{id}` (fresh, with `version`), the booked days exclude the reservation itself and start at its first day when that is before today, there are no quick picks, "Lagre" is disabled until something changed, and a red "Slett reservasjon" button opens a confirm action sheet. A `412` (changed by someone else) shows a blocking dialog whose only button, "Last inn på nytt", remounts the editor with fresh data (edits are lost, no merge); a `404` on load or save says the reservation is gone and reports `gone`; a `404` on delete counts as deleted. On Home the whole `ReservationCard` of the current and the next visit is tappable (a Framework7 `ListItem` link, named by its text) when the user may edit, and opens `EditReservationPopup` for that `reservationId` (from the stats API). The hook `useEditReservation` (exported through `index.ts`) holds that state for every page: it returns `editReservation` (the card's `onEdit`, undefined when `useCanEditReservation` says no) and `editorProps` (`opened`, `reservationId`, `onClose`) to spread on the popup; the page adds no reload for a change (see "Data shared between tabs"). The card (`ReservationCard`, with `AvatarStack` and `ReservationCardSkeleton`) lives in `features/reservations/components/` and is exported through its `index.ts`; its guest type `CardGuest` fits both the live stats' and a reservation's guests, and `kind` is `current`, `next` or `past`. After `saved`, `deleted` or `gone` (and after a create) every page that shows reservations fetches its data again through the invalidation signal (see "Data shared between tabs" in Gotchas); closing without a change does not. `onChanged` and `onCreated` are optional: a page does not need them to refresh. The Kalender tab reuses the card and the editor. Failures follow "One path for a failed API call" above: a period problem from the server (`OVERLAP` and so on) shows in the same message under the period card, other problems show inline under the guest list. "Opprett" (disabled while the period has a problem) is at the top right of the popup, the close "X" at the top left.
- **Framework7 `Popup` in the flow:** it renders its content also while closed (mount the content when it opens); it cannot veto a close, so swipe-to-close and backdrop-close are off and only the close "X" ("Avbryt") closes it (with a confirm when the draft has changed); the system back button is not intercepted. **Never put a `<View>` inside a popup or page here**: in the real app a nested view tries to load a route and the app hangs (tests hang too). Use `<Page>` directly in a `Popup`.
- **Calendar** (`features/calendar/`): `CalendarPage` owns the view (`ViewSwitcher`: Måned and Liste; it opens on Måned and the choice is not remembered), the month on show (its first day, `yyyy-MM-01`), the data of the shown view, the calendar handle (for "I dag"), `useEditReservation` and the new-reservation popup. `MonthView` is presentational: the grid in a card and one flat list of `ReservationCard`s, chronological, in the state colors (green current, blue every future stay, gray previous), with a skeleton while loading, "Ingen besøk i <måned>" when empty and `ErrorState` on failure. The state, the color and the status line come from the group the API put a reservation in and its numbers (`remainingNights`, `daysUntil`), never from client date rules. The navbar has no title and no avatar (the profile link is on Home only): the "+" (`Ny reservasjon`, hidden by `useCanReserve`) sits alone at the top right, and "I dag" is a link floating above the grid's top right corner, rendered only while another month than today's is shown (it takes no room, so the grid does not move). Pull-to-refresh fetches the shown view's data again, and so does any reservation change in the app, also one made from another tab (the invalidation signal). A tap on a day of a stay scrolls to that stay's card (`scrollIntoView`, with `scroll-margin-top` for the pinned navbar); a day without a stay does nothing. Both views load through one hook, `useReservationGroups` (an optional `{ from, to }` window, none means every reservation; `enabled`; `loading` / `ready` / `error`; `reload` without `loading`; a late answer for another window or a disabled hook is dropped); `useMonthReservations(month)` is a thin wrapper that passes `monthWindow`. Only the shown view fetches: the other view's data is dropped and fetched again on return, and `month` is reset to today's month when Måned is shown again (the grid starts there). Both views draw the cards with `ReservationCards` and the skeleton and error with `ReservationsStatus`. **Liste** (`ListView`, presentational) is Måned without the grid: one request for every reservation (`GET /api/reservations` without a window, no paging) and sections that are drawn only when they have a visit: **Pågår nå (n)** (the current one), **Neste (n)** (soonest first) and **Besøk i <måned> <år> (n)** for the previous ones, newest month first and newest visit first inside a month (`listSectionsOf` in `lib/list-model.ts`; a stay is in the month it starts in; `formatMonthYear` always writes the year). "Ingen besøk" shows when there is none at all, and there is no "I dag" link. Section headers are native `BlockTitle`s and are not sticky (tried and dropped: Framework7 gives no sticky header for card content and the custom rule did not line up with the pinned navbar). The grid is Framework7's inline `Calendar` (`MonthCalendar`, a thin wrapper, as there is no React component), not a custom grid:
  - A stay is drawn from Framework7's own range classes (`rangesClasses`: a left cap, `range` between, a right cap, all with `cabin-day-<kind>`; a one-day stay gets `cabin-day-single`, a tint on the day number). `features/calendar/lib/month-model.ts` builds them. On a day where one stay ends and the next starts the later stay owns the day, so the earlier pill ends a day early; a stay cut to zero days is not drawn (its card still shows).
  - Create it once in an effect and clear the container before and after it (`destroy()` leaves the markup behind, so StrictMode would show the grid twice). Never call `update()` while a month change is animating: it cuts the animation short and Framework7 stays "animating", so later changes are not reported; the redraw waits for `monthYearChangeEnd`. Redraw only when data arrives, not during a swipe. While another month loads the grid keeps the previous stays; a failed load replaces them (and the cards) with the error.
  - `dayClick` and `monthYearChangeEnd` give a 0-based month. Framework7 opens on the device's date: the wrapper jumps to the Oslo month when that differs. `setYearMonth` to the month already shown fires the event again, so the wrapper ignores a month it has already reported.
  - CSS fixes in `MonthCalendar.css` (checked in a browser at 360 to 500 px): a height that fits six weeks, narrower arrow buttons so "desember" is not cut, the left and right caps that Framework7 hides in the last and first column, the one-day tint, and the hidden selected-day circle (a tapped day is added to the selection after `dayClick`: never clear it, that strips the pill classes).
  - jsdom never fires `transitionend`, so a test finishes a month change by dispatching it on `.calendar-months-wrapper`.
- **Framework7 `Calendar` in the flow:** `disabled` days only block tapping, a range can still cover them (so the overlap is also checked inline); `rangePickerMinDays`/`MaxDays` silently empty the selection on a bad tap and are not used; `change` fires after every tap, so the period is only updated with two dates; on the iOS theme `footer` and `toolbarCloseText` do nothing (no "Ferdig" button). The calendar counts months from 0 in `data-date`.
- **Framework7 `List` children:** only `ListItem`, `ListInput` and `ListButton` elements go inside the list's `<ul>` (it checks the component name). A wrapper component of your own in a `List` ends up outside the card, as a bare `<li>` with list bullets and no background. Write a function that returns the element(s) (an array for several) instead of a component. `List` flattens such arrays into one list, so the keys must be unique across all of them (include a label in the key); two arrays with the same keys made rows appear twice.
- **Framework7 `Sheet` and `swipeToClose`:** do not use `swipeToClose` on a React `Sheet`. In development React's StrictMode mounts the sheet twice and Framework7 leaves a touch handler on the destroyed first one, so the first touch (for example in a search field inside the sheet) throws `Cannot read properties of undefined (reading 'swipeToClose')`. Close a sheet with a button (see `GuestPicker.test.tsx`).
- **Avatars:** `Avatar` takes the `avatarUrl` from the API response (`GuestResponse`, `MeResponse`, `LiveGuestStats`), never a guest id. A `null` `avatarUrl` means no avatar and no request; the URL has a `v` parameter that changes with the image, so a new image is fetched again.
- **Framework7 iOS theme (Liquid Glass) details:**
  - The navbar's glass pill is drawn around the whole `.left` and `.right` group, not around a link, so to tint a navbar button tint the group (`.right:has(.modal-confirm)`, see `shared/ui/modal-chrome.css`). A group with no content is still drawn: an empty `NavLeft` is an empty circle.
  - `.disabled` sets `opacity: .55 !important` and `pointer-events: none`. Do not add your own dimming on top of it for the same element.
  - A swipe button gets `10px 16px` padding made for text; an icon-only one needs equal `--f7-swipeout-button-padding-*` (see `GuestsSection.css`) to be a circle.
  - The iOS `Sheet` background is translucent (`--f7-glass-bg-color`): the page behind shines through. Set `--f7-sheet-bg-color` if it must not (`GuestPicker.css`).
  - Framework7's skeleton font has only ASCII glyphs: keep placeholder texts ASCII (`FlowSkeleton.tsx`, `HomeSkeleton.tsx`).
- **Messages in the flow:** a problem the user must fix is a red `Block` with a `CircleAlert` (`.flow-message`); a note about something the app did is a muted `BlockFooter` with a `TriangleAlert` in the warning color and a close button (`.guests-note`); an explanation of a control is a plain `BlockFooter`.
- **Framework7 `Toggle`:** its input is controlled, so `event.target.checked` is already reset inside `onChange`; flip from your own state instead.

## License

[MIT](LICENSE)

- **Stale PWA after the Access session expires:** the installed app serves the cached shell without touching the network, so an expired Access session goes unnoticed, and the browser's own `sw.js` update check is silently redirected to the login page. The app therefore fetches `sw.js` itself through `appFetch` every 10 minutes and when it returns to the foreground (`src/app/update-check.ts`, used by `UpdatePrompt`). A `401` shows the toast "Økten din er utløpt" with a **Logg inn** button that unregisters the service worker, clears the caches and reloads into the Access login. Lengthening the Access session duration in Cloudflare makes this rare.
- **Tapping Oppdater reloads by itself:** vite-plugin-pwa reloads when the browser says the new worker took control, but an installed iOS PWA often never says it: the new version was only active after closing and reopening the app. `applyUpdate` (`src/app/update-check.ts`) also reloads on `controllerchange`, and after 2.5 s regardless (asking a still-waiting worker once more first).
- **Pull to refresh:** tab pages use `AppPage` (`src/shared/ui/AppPage.tsx`) instead of `Page`, which turns on Framework7's pull-to-refresh. A pull runs `refreshApp` (`src/shared/lib/app-refresh.ts`), which `UpdatePrompt` has registered so features need not import from `app/`: it checks for a new app version right away, then shows "Du har nyeste versjon", the update toast (new version), "Kunne ikke se etter oppdatering" or the session-expired toast. A page can add its own action with `<AppPage onRefresh={...}>`; Hjem uses it to fade in another random hero photo (otherwise a photo is picked once per app launch), and pages with data will use it to reload that data. Use `AppPage` for every new tab page.
