# Rough on Purpose

The AERO team's website. Plain static files: no server, no tracking, no cookies.

    npm install
    npm run dev          # review copy, shows held items with a "waiting for a yes" tag
    npm run build        # public copy, in dist/
    npm run audit:site   # checks the public copy for contact details, dated tests, held items and unknown numbers

| To change | Open |
|---|---|
| Any words | `content.ts` |
| What is switched on | `launch.ts` |
| The results | `results.json` |
| Where the camera goes | `src/engine/choreo.ts` |

Quotes, lab photos and names wait in `held/`. Git ignores each one until its switch in `launch.ts` is on, because the repository is public too.

## Two versions, one set of words

A small script in `index.html` picks the version before anything is drawn: phones get `build/phone.ts` + `src/phone.ts` + `src/phone.css`, everything else gets `build/render.ts` + `src/desk.ts` + `src/style.css`. Both read `content.ts`, `results.json` and `launch.ts`, so a change there reaches both. Short phone-only wording is in `content.ts` under `phone`. To see the laptop version on a phone, add `?laptop` to the address. If you change the 3D on the phone screens, run `scripts/phone-stills.mjs` again: those pictures are what a phone without 3D shows.

## The air, the prediction and the wake

- All moving air is drawn as grains (`src/engine/smoke.ts`): free air and air on the skin, the rolling wake, and the edge of the thin layer. Grains marked "calculated" follow the team's calculated airflow. The bubble and the wake are sketches.
- The prediction chart, the wake readout and the small labels are in `src/ui/bars.ts`, shared by both versions.
- `groupPhoto` in `launch.ts` shows `held/photos/team.webp` in "It started with a drone".
- Wing names on the site: W1 is the rough wing, W2 is the smooth one. In the data files the rough wing is called `rough`.
