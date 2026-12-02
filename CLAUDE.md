# AngaWatch pitch site

Team AngaWatch (Ryan, Gitahi, Neema, Strathmore) pitches at **Latitude59 Kenya, Friday 4 December 2026, 11:00**, a 3 to 4 minute slot. This repo is everything shown on the screen:

- **The site** (`/`, `index.html`, `src/site/`): what people see when they scan our QR. A scroll-driven 3D story on the same greenhouse world as the stage, with a "run a night yourself" demo, the film and a WhatsApp contact. Vanilla TS + GSAP + Three.js, mobile first.
- **AngaWatch Live** (`/live/`, `live/index.html`, `src/main.tsx` React app): the full interactive simulated greenhouse dashboard with the blight clock and SMS alerts.
- **AngaWatch Stage** (`/stage/`, `stage/index.html`, `src/stage/`): the live 3D pitch that replaces slides. One clicker, one screen; it ends by playing the 60-second film.

Live at https://angawatch.rytrix.co.ke (Vercel project `angawatch-pitch-demo`, owned by Ryan).

## How we work (read this first)

- **Never push to `main`.** Make a branch, commit, push it, and open a pull request with `gh pr create`. Ryan reviews and merges.
- **Don't deploy.** The Vercel project is not connected to GitHub, so pushing never changes the live site. Ryan deploys from his laptop after merging, and also rebuilds the offline pitch folder.
- **The build must pass before you open a PR:** `npm run build`.
- **This repo is public for now.** Commit with your GitHub noreply email (`gh api user -q '"\(.id)+\(.login)@users.noreply.github.com"'`), never a personal Gmail. Never commit secrets; `.env*` is ignored.
- If you're unsure whether a change fits the pitch, ask in the PR instead of guessing.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (Node 24 or newer) |
| `npm run dev` | Build, watch and serve at http://127.0.0.1:5180. Reload after edits |
| `npm run build` | Typecheck, production build to `dist/`, plus the offline single files `dist/AngaWatch-Live.html` and `dist/AngaWatch-Stage.html` |
| `npm run preview -- --port 5181` | Serve `dist/` |
| `npm test` | Simulation tests (`tests/simulation.mjs`) |

- Always use `npm run build`, **never `npx vite build`**: plain Vite skips the second page and the offline files, and wipes `dist/stage`.
- On Windows, if PowerShell blocks `npm.ps1`, use `npm.cmd`.

## Site map

- `src/site/story.ts`: the chapters in scroll order (hero, night, blight, loss, meet, clock, sms, morning, soil, auto, demo, pays, market, team, ask, funds, film, end). Each chapter has a scene, camera keys over its hold (`t` 0..1), and phone framing (`focusM`, `zoomM`, `dollyM`).
- `src/site/main.ts`: scroll to world state, camera paths, the HUD, labels pinned to the 3D, count-ups, quality scaling.
- `src/site/demo.ts`: the touch demo chapter (scenarios, EN/SW, HALI/MSAADA replies) driving the simulator in `src/sim/`.
- `index.html` + `src/site/site.css`: the chapter copy and cards. `public/404.html` is the not-found page.
- The site loads stage assets from `/stage/` (models, film). Contact is WhatsApp `+254 733 333 147`.

## Stage map

- `src/stage/beats.ts`: the beats in pitch order (`title`, `night`, `blight`, `loss`, `meet`, `clock`, `sms`, `morning`, `soil`, `pays`, `market`, `team`, `ask`, `film`, `end`). Each beat has a speaker, speaker notes and steps; a step returns a GSAP timeline. Each → press is one step.
- `src/stage/world.ts`: the Three.js greenhouse (plants, node, fog, drip, fans, vents, misters). `world.state` holds tweened values such as `auto`, `fans`, `mist` and `drip`.
- `src/stage/main.ts`: keys, camera, timer, render scale.
- `stage/index.html` + `src/stage/stage.css`: the overlay cards for each beat.
- URL options: `?beat=soil&step=1` jumps to a beat, `&debug=1` exposes `window.__stage`, `&notes=1` shows notes and the timer, `&q=low` lighter graphics, `&scale=0.7` forces render scale.
- `public/stage/film.mp4` is rendered in a separate project. Don't edit or re-encode it.
- Changing the number of presses or what a beat says? The pitch script and playbook must change too, so mention it in the PR.

## Pitch rules (the content must stay true)

- **There is no pilot yet.** Never claim customers, pilot farms, field validation or real readings. The demo uses simulated data; the map shows where greenhouse farming is, not customers.
- **Automation is honest:** AngaWatch can switch on vents, fans, misters and drip valves a farm already has. The vent relay is tested in software only, and switching real equipment is pilot work.
- **Numbers used everywhere** (script, playbook and film match these, so don't change them without Ryan): KES 4,000 a month per farm with the kit included, paid by M-Pesa, plus KES 2,000 for each extra tunnel; kit about KES 18,000 installed; about 68% margin; payback about 5 months; about 50,000 greenhouse farmers in Kenya; break even at 150 to 200 greenhouses; the ask is USD 10,000 for 10 tomato greenhouses over six months.
- Money is in KES; phone numbers are +254.
- **No em dashes** in anything on screen. Use commas, colons or full stops.
- Keep text big enough to read on a projector.

## Must keep

- The **"Built by Rytrix"** credit linking to https://rytrix.co.ke (`target="_blank" rel="noopener"`): `src/ui/Footer.tsx` on the live demo, `#credit` in `stage/index.html`.
- The QR on the end card (`public/stage/img/qr.svg`) has the Rytrix R in its centre and points to angawatch.rytrix.co.ke. Don't swap it for a plain QR.
- Check layout at 375px wide as well as 1280x720 and 1920x1080 (projector).
- The stage must work offline: no new CDN links or web fonts loaded at runtime. Bundle everything.
