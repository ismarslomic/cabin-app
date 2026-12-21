# cabin-app

Slomic Smarthytte: mobile-first PWA (React 19, TypeScript, Vite). UI text is Norwegian Bokmål (`nb`); code, comments and docs are English. See `README.md` for what each tool is for.
This file overrides the global Kotlin/Gradle instructions: this is a **pnpm** project.

## Commands

- Node 26, exact version in `.nvmrc`. Run `nvm use` in a new shell first (`source ~/.nvm/nvm.sh && nvm use`).
- Package manager: `pnpm` only. Never npm or yarn.
- `pnpm dev`, `pnpm test` (Vitest, once) / `pnpm test:watch`, `pnpm typecheck`, `pnpm lint` (type-aware via oxlint-tsgolint), `pnpm build` (includes type-check).
- Handle promises: await them, or mark with `void`. `no-floating-promises` is an error.
- `pnpm format` writes formatting (oxfmt); `pnpm format:check` verifies it. Do not hand-format.
- `pnpm test:coverage` shows coverage (`coverage/` is git-ignored). CI (`.github/workflows/ci.yml`) runs the same steps as `pnpm check` plus coverage, and uploads it to Codecov (`codecov.yml` holds the PR check rules).
- **`pnpm check` before every commit** (format check, lint, build, tests). Run `pnpm format` first if it reports formatting. Fix failures before committing.

## Structure

Group by feature, not by technical layer. Full rules in `README.md` ("Folder structure").

- `src/app/`: wiring only. `src/features/<name>/`: pages, components, hooks, api, tests.
- `src/shared/`: everything feature-agnostic. `src/styles/`: global styling only.
- **Generic helpers go in `src/shared/lib/` as soon as you write them**, even if only one feature uses them today. Test: could another feature use it unchanged, without any reservation, profile or Home concept? If yes, it is generic. Domain logic stays in its feature (for example the 02:00 reservation rule, status texts, `parseBirthYear`).
- **Before writing a helper, look in `src/shared/lib/`** (`ls`, grep; the README "Folder structure" chapter lists what is there) and reuse or extend the file for that topic (dates, times, numbers, distance, http, API errors) instead of adding a near-duplicate or a generic function inside a feature folder. A new shared helper gets a test next to it and a JSDoc `@example`.
- Features never import another feature's internals, and never import from `app/`.
- Use the `@/` alias for `src/`, not `../../..`.
- **Format with built-ins, not hacks.** Numbers, units and percentages go through `Intl.NumberFormat('nb-NO', ...)` (`useGrouping: 'always'` where four-digit numbers must be grouped, `style: 'unit'`, fraction digits), dates through `date-fns`. No regex, `toFixed`/`split` or manual separators for formatting. Check MDN or the existing `shared/lib` helper before writing any formatting code.
- **Coverage rules** (`codecov.yml`): a PR may lower total coverage by at most 2 points, and the lines it changes must be covered at least 80%. Write tests with the code, run `pnpm test:coverage` before committing and check the changed files in the report; if a changed file is under 80%, add tests before asking to commit.
- Tests sit next to the code (`Foo.test.tsx`). Import `describe`/`it`/`expect` from `vitest` (no globals). Query by role/label, use `userEvent`, not `fireEvent`. Write or update a test with every feature change.

## Framework7

- UI is Framework7 React (`framework7-react`) on top of `framework7/lite-bundle`. Use its components (`Page`, `Navbar`, `Block`, `List`, ...), not custom HTML/CSS, and check https://framework7.io/react/ for the API.
- A page component has `<Page>` at the root and lives in `features/<name>/pages/`. Each feature exports its routes in `features/<name>/index.ts`; `app/routes.ts` collects them.
- App parameters live in `app/f7-params.ts`. Framework7 has no locale files: set built-in Norwegian texts through component parameters.
- **Accessible names are for the tests, not a requirement of the audience** (about 20 known users, none with accessibility needs). A control should be findable by role and name so tests stay simple (`getByRole('checkbox', { name: ... })`), no more. Try a Framework7 component first: add `aria-label`, or a real `<label htmlFor>` for inputs, and check in a test that the query works. Write a custom component to get a name only when that provably does not work _and_ a name-less control would make tests clearly harder; say why in a comment. Never write a custom replacement for a Framework7 component on an assumption.
- Tests that render Framework7 need `matchMedia` (stubbed in `src/test/setup.ts`), `StrictMode`, and async `findBy*` queries.

## PWA

- Config in `vite.config.ts` (`VitePWA`), update toast in `src/app/UpdatePrompt.tsx`. Update strategy is `prompt`: never auto-reload the page.
- Icons are generated: edit `public/favicon.svg`, run `pnpm generate-pwa-assets`, commit the PNGs. Keep `theme_color` in the manifest equal to the `theme-color` meta in `index.html`.
- Keep `useCredentials: true` in `VitePWA(...)`: the app sits behind Cloudflare Access, which would otherwise redirect the cookie-less manifest request to the login page.
- The service worker only exists in a production build. Test PWA changes with `pnpm build && pnpm preview`, not `pnpm dev`.
- Mock `virtual:pwa-register/react` in tests that need update states.

## Docker

- `Dockerfile` (build with Node, serve with `nginx-unprivileged` on 8080), `nginx/`, `docker-compose.yml`. Target is a Raspberry Pi 5 (`linux/arm64` only). TLS is done by a Cloudflare Tunnel container on the external Docker network `cabin-visits-shared`; the app has no host port. `docker-compose.yml` is the exact file deployed on the Pi (pinned image tag, Diun labels): after a release, bump the image tag in it.
- Base images are pinned by exact version and digest. Never change them to a floating tag like `node:26`. To bump, pull the new tag, copy the digest, change tag and digest together. The Node version in the `Dockerfile` must equal `.nvmrc` exactly (a CI step checks it); bump both together. There is no corepack in the Node image; pnpm is installed from `packageManager`.
- Do not weaken the nginx caching rules: `sw.js`, `workbox-*.js`, `manifest.webmanifest` and HTML must stay `no-cache`; only `/assets/` is immutable (and without `always`, so errors are not cached). A new nginx `location` that uses `add_header` must include `security-headers.conf`.
- The Content-Security-Policy in `nginx/security-headers.conf` allows only the app's own origin. A feature that calls an external API or loads external images or fonts must add that origin to `connect-src`, `img-src` or `font-src`, or the browser will silently block it.
- The `Permissions-Policy` denies camera, microphone, location, payment and USB. To let a feature use one, allow only our own origin for that single directive (e.g. `geolocation=(self)`); do not delete the header.
- Authentication is Cloudflare Access in front of the tunnel (not in this repo). All HTTP requests the app makes (`fetch`) must go through the shared helper `appFetch` in `shared/lib/http.ts`, which sends `X-Requested-With: XMLHttpRequest`, so an expired Access session gives a `401` to handle instead of a login redirect. This is a request header set in code; nginx cannot add it.
- Images are published only by `.github/workflows/docker.yml`, when a GitHub Release `vX.Y.Z` is published (tags `X.Y.Z`, `X.Y`, `X`, `latest`; no `0` tag for 0.x). Never push images by hand. Trivy gates every build: fixable HIGH/CRITICAL findings fail it. Fix them by updating the base image or packages; do not lower the gate. Do not create releases unless the user asks: it is a public action. See the "Releasing the Docker image" chapter in `README.md`.
- After changing the Dockerfile or nginx config, build and run the image and check headers with `curl -I`; the PWA offline behaviour and CSP violations are what break silently.

## Updating dependencies

- Follow the "Updating dependencies" chapter in `README.md`; do not improvise. Key rules: `framework7` and `framework7-react` always the same version; `vitest` and `@vitest/coverage-v8` exactly the same version; `oxlint`, `oxlint-tsgolint` and `oxfmt` together; `@types/node` follows the Node version.
- Docker base images: change the tag and the digest together (`docker buildx imagetools inspect <image:tag>`), and keep the Node version equal to `.nvmrc`.
- Dependabot (`.github/dependabot.yml`) opens weekly PRs for npm, Docker base images and Actions, with groups for packages that must move together. Do not merge a Dependabot PR with red CI. A `node` image PR needs a commit on its branch that sets `.nvmrc` to the same version. Keep the groups in `dependabot.yml` in step with the "must move together" table in the README.
- Never run `pnpm update --latest` on everything at once. Update one group, run `pnpm check`, commit.

## GitHub

- Direct pushes to `main` are allowed for the owner; force pushes and deleting `main` are blocked by the ruleset in `.github/rulesets/main.json`. It requires the checks named `check` (job in `ci.yml`) and `image` (job in `docker.yml`): do not rename those jobs without updating the ruleset.
- Do not create releases, change repository settings or visibility, or publish anything without the user asking: those are public actions.

## Backend API

- Types come from `openapi/cabin-visits.json` via `pnpm sync-api-spec` / `pnpm generate-api` (`src/shared/api/schema.ts`, generated: never edit by hand). Import them as `components['schemas'][...]`. See the "Backend API" chapter in `README.md`.
- Call the API only with relative `/api/...` URLs through `appFetch`; never hard-code the backend hostname. In dev, `API_PROXY_TARGET` and `CF_ACCESS_JWT` in the git-ignored `.env.local` set the Vite proxy target and the Access cookie (README "Backend API"). The proxy is dev-only: never add auth tokens to app code or the build.
- A shared per-session cache (`features/profile/api/profile-store.ts`) holds the profile; only the Home navbar shows `ProfileNavLink` from `features/profile/index.ts`, beside the `NotificationBell` of `features/notifications/index.ts`.

## Dates and times

- Use `date-fns` and `@date-fns/tz` through `shared/lib/dates.ts` (generic helpers, how dates are written, today in Oslo) and `shared/lib/times.ts` (Oslo time of day to UTC instants) and `features/reservations/lib/times.ts` (the times a reservation may have); never hand-write date arithmetic, DST, time zone code or month and weekday lists. Dates are `yyyy-MM-dd` strings, times are Oslo time (`Europe/Oslo`), and the API gets UTC instants. "Today" is always `todayInOslo()`, never the device's date. Dates are written by `formatDate`/`formatDateRange` (year only when it is not the current year); `formatMonthYear` always writes the year. **A date with a time of day is always written by `formatInstant` (or `formatInstantRange` for a period) in `shared/lib/times.ts`, which uses "I går", "I dag" and "I morgen" (capital only as the first word of a text: `{ inSentence: true }` inside a sentence); never combine `formatDate` and a time by hand.** See the "Dates and time zones" gotcha in `README.md`.

## Icons

- Use `lucide-react` only; import each icon by name (`import { House } from 'lucide-react'`). Never `import *` or look icons up by string, which breaks tree-shaking.
- No hard-coded colors (icons use `currentColor`). Icon-only controls need an `aria-label` on the control.

## Data shared between tabs

- Framework7 keeps every tab's page mounted. A page that loads its data once will show stale data after a change made on another tab. Never fix that with a reload in a popup callback, a tab-show hook or a manual refresh.
- Follow the invalidation pattern ("Data shared between tabs" in `README.md`): the code that changes data calls the feature's `notify<Things>Changed()` (wrapper around `invalidate(topic)` in `shared/lib/invalidation.ts`; in the API function after the API said OK, and in a popup for a case the API cannot see, such as a reservation that turned out to be gone); each data hook passes its silent reload to the feature's `useOn<Things>Changed(...)`. The topic string lives only in the feature's `events/<things>-changed.ts` (not in `api/`: it makes no request). Pages do not add their own reload to `onChanged`/`onCreated`. A listening data hook numbers its requests and ignores late answers (copy `useReservationGroups`/`useHomeStats`).
- New feature that shows reservations, or numbers made of them: use `useOnReservationsChanged` from `features/reservations/index.ts` in its data hook. New kind of data: a new `events/<things>-changed.ts` and a test that it notifies on success only.

## Error feedback

- Before adding or changing any error, loading or confirmation UI, read "User feedback and errors" in `README.md` and follow it: inline errors where the problem is, toasts at `top` only for transient failures, modal alerts only for blocking cases, never show `ApiError.message`.
- Error texts per `ApiError.code` live in the feature (`features/<name>/api/`); generic ones in `shared/`.
- **One path for failed API calls.** API files turn a bad answer into `ApiRequestError { status, code }` with `ensureOk(response)` (`shared/lib/api-error.ts`). Callers run `classifyFailure(error)` (`session`, `forbidden`, `network` or `api`), then `handleCommonFailure(...)` (`shared/ui/failure-feedback.ts`), which reloads for login, shows the no-access alert or the network toast. A feature writes only what is its own: the `ApiError.code` to text mapping and where the text goes. Never write `instanceof SessionExpiredError`, `reloadForLogin()`, a `403` check or a failure toast in a feature; extend the shared helper if a case is missing.

## Adding a feature

1. Create `src/features/<name>/` with `pages/`, `components/`, `hooks/`, `api/` only as needed.
2. Pages: `<Page>` at the root, Framework7 components inside, Norwegian UI text, `lucide-react` icons.
3. Export the routes from `features/<name>/index.ts` and add them to `src/app/routes.ts`.
4. Write tests next to the code. Run `pnpm check`.
5. If the feature shows data that another tab can change (or changes data other tabs show), follow "Data shared between tabs".
6. Update `README.md` if the feature adds a tool, a convention or a gotcha.

## Workflow

- **Confirm the plan before executing it.** Present the plan (decisions, files, approach) and wait for an explicit go before writing code. An earlier answer to a question is not a go.
- **Plans** live in `.claude/plans/<name>.md` and start from `.claude/plans/TEMPLATE.md`. Only `TEMPLATE.md` is tracked in git; the plans themselves are local working notes and are never committed. The template has a status line, Q&A table, What is done, What is left and working agreements. Update the status line, Q&A, What is done and What is left in the same step as the work, mark an overridden Q&A row "Superseded" at once, and close or delete the plan when its PR is merged.
- **Confirm before every commit.** Show what will be committed (files and message) and wait for approval each time; approval for one commit does not cover the next.
- **Peer review before asking to commit.** When a change is finished and `pnpm check` is green, start a separate review agent (Agent tool, fresh context, read-only: it must not edit files) for the uncommitted changes and for the commits on the branch that have not been reviewed yet. Give it only the scope (`git diff`, commit hashes) and where the rules are (`CLAUDE.md`, `README.md`, the plan in `.claude/plans/`); do not hand it your own conclusions. Ask it to flag generic helpers written inside a feature folder and duplicates of something already in `src/shared/lib/`. **Wait for its report** and do not continue other work meanwhile. Then check each finding yourself, fix the valid ones, run `pnpm check` again, and give the user a short summary: findings, what was fixed, and what was not fixed and why. Only then ask for approval to commit. Do not review the same commit twice.
  - **Reviewed code is a fixed point; anything after it is unreviewed.** "Do not review the same commit twice" means do not re-review code a reviewer already saw. Every change made after a review (fixes for its findings, new tests, refactors) is new code: run a second review that covers only that delta before asking to commit. Never skip it because the fixes look small, and never reason from "the rule says once".
  - **Do not triage findings by your own guess of severity.** Fix every valid finding, or say why it is genuinely wrong or out of scope (a real reason: wrong, conflicts with a decision, belongs to another commit). "Low severity", "cosmetic", "rare" or "shared with tested code" is not a reason to leave a valid finding, a missing test or a UX gap unfixed. If you think one should wait, ask the user instead of deciding silently, and list it in the summary with that question.
  - **State what you did not do, plainly.** If a step of this workflow was skipped or only partly done (a review not re-run, a path without a test), say so in the summary to the user; do not let a summary imply the process was followed in full.
- Small, focused commits; end commit messages with the Co-Authored-By line. Never force push.
- Match existing style. Do not reformat files you did not touch.
- Check the library's current docs before configuring it; do not rely on memory.
- New dependency: add it with `pnpm add`, document what it is for in the `README.md` Stack table and any rules in this file, in the same commit.
