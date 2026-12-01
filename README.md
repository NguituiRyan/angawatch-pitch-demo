# AngaWatch Live

An interactive, offline-safe greenhouse demonstration for the AngaWatch pitch at Latitude59 Kenya, 4 December 2026. All readings, weather, alerts and farmer actions are simulated. No real SMS is sent.

## Run and present

- `npm run dev`: builds once, watches source files and serves http://127.0.0.1:5180. Reload after edits. Development output stays in the ignored `.dev/` directory.
- `npm run build`: strict TypeScript checks, Vite production build and a self-contained offline file.
- For the pitch, open **dist/AngaWatch-Live.html** directly in the browser. Code, fonts and logos are embedded. No running server or internet connection is needed.
- `npm run preview`: optional local server for the normal production build.

If Windows PowerShell blocks `npm.ps1`, use `npm.cmd` for these commands. The Vite API and Rollup watch entry points avoid parent-directory probes blocked by this restricted Windows workspace.

## Keyboard controls

| Key | Action |
| --- | --- |
| 1 | Calm day |
| 2 | Blight night |
| 3 | Dry spell, two compressed days |
| 4 | Nutrients drop, accelerated add-on preview |
| 5 | Heat spike |
| R | Restart the selected scenario |
| Space | Pause or resume |
| P | Presenter mode, hides controls and the idle cursor, holds the latest SMS spotlight |
| S | Toggle the large SMS spotlight |
| F | Toggle fullscreen |
| L | English / Swahili, including existing messages |
| X | After HIGH, show crop loss without a warning. Press again to rewind and resume. |
| Escape | Exit presenter mode |

New AngaWatch messages also slide into a large 32px spotlight over the scene for five seconds at projector size. The risk badge and blight clock stay clear. In presenter mode the latest message stays visible until replaced or hidden with S. Language changes update the current spotlight immediately. Compact desktop controls scroll inside the existing dock; keyboard shortcuts always remain active.

Night uses a local procedural sky, seeded stars, cool moonlight and pale drifting damp air. At dawn, open vents carry the fog out through the sides. The HIGH alert moves the camera toward the node and back.

Drag to explore the greenhouse. Sensor hotspots explain the node. HALI requests status; MSAADA requests help. Replies arrive after 1.2 seconds. Resetting or changing scenarios cancels pending replies.

Default pace is one simulated hour per 1.5 seconds, with reading pauses at the story beats. Blight night takes about 50 seconds: WATCH at 01:40, HIGH at 05:40, vents at 06:00, protectant at 08:40 and LOW at 10:00. Slow and fast are 3 and 0.6 seconds per hour. Hidden tabs and pause do not skip the story.

## Model and checks

`src/sim/` is pure TypeScript with seeded noise. Complete hourly mean temperature and humidity determine exposure. Thresholds are field-calibratable, illustrative settings, not a field-validated disease model. The clock retains exposure history after the scripted protective actions clear the risk.

The EC probe is an add-on in development. Long messages use linked SMS segments. The help telephone number is a demo number. No customers, pilots or field validation are claimed.

- `npm test`: deterministic replay, five full scenarios, event ordering, cooldowns, risk boundaries and bilingual messages.
- Projector check: node tests/projector-smoke.mjs. Tests spotlight timing, full EN/SW text and clear bounds, night captures, S/P controls, desktop type sizes and responsive overflow. Uses the same local preview below.
- Optional Windows browser checks use installed Microsoft Edge and Node 24, with no extra packages. Start `npm run preview -- --port 5181`, then run `node tests/browser-smoke.mjs`.
- `node tests/browser-smoke.mjs --standalone` checks the direct-file offline build. Screenshots and reports stay in ignored `.qa/`.

Verified at 1366×768 and 1920×1080 without page scrolling, and 375px without horizontal overflow. The full browser story completed in 51.7 seconds with no console errors or external asset requests. Hardware frame rate still needs checking on the pitch laptop.

Simulated data for demonstration.

Built by [Rytrix](https://rytrix.co.ke).
