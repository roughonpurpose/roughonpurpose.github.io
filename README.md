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

Quotes and lab photos wait in `held/`. Git ignores each one until its switch in `launch.ts` is on, because the repository is public too.

## Two versions, one set of words

A small script in `index.html` picks the version before anything is drawn: phones get `build/phone.ts` + `src/phone.ts` + `src/phone.css`, everything else gets `build/render.ts` + `src/desk.ts` + `src/style.css`. Both read `content.ts`, `results.json` and `launch.ts`, so a change there reaches both. Short phone-only wording is in `content.ts` under `phone`. To see the laptop version on a phone, add `?laptop` to the address. If a window is resized past the limit, `src/main.ts` loads the other version at the same section. If you change the 3D on the phone screens, run `scripts/phone-stills.mjs` again: those pictures are what a phone without 3D shows.

## The air, the prediction and the wake

- The wind tunnel (`src/engine/tunnel.ts`) is drawn from the team's photo of it. `src/data/tunnel.json` holds its edges, traced in the photo and placed in 3D so that they fall on the picture from where the photo was taken. Depths behind the picture and everything past its right edge are guesses, so it is labelled "sketch, not to scale". The wake screen keeps a plain outline.
- All moving air (`src/engine/smoke.ts`) is drawn only as dots, never lines. They are soft, half see-through and uneven, thicker in some places and thinner in others, but never missing. The full sheet of air at the near end is painted before the wing, so it never covers it. A thinner sheet runs the whole length of the wing: it splits at the front edge, follows the skin and closes up behind, and only shows faintly in front of the wing. Each dot has its own transparency: most are faint, a few clear. No sheet ends in a line: its dots just get rarer. In the tunnel, one curtain of air as tall as the wing takes the place of the sheets. Air marked "calculated" follows the team's calculated airflow, which is the same all along the wing. Slow turns are added on top so it moves like smoke, and they die out near the wing. The thin layer, the bubble and the wake are sketches. The air has its own clock, slower close up. No text has a panel behind it over the 3D: the bottom of the screen fades to night instead.
- The prediction chart, the wake readout and the small labels are in `src/ui/bars.ts`, shared by both versions.
- The page ends in a footer (`foot` in `content.ts`): contents, sources, partners and a thank-you. `src/ui/logos.ts` lets the partners' logos settle out of dots the first time they are seen.
- `held/photos/lab.webp` sits faintly behind the lab text. Screens and the whiteboard in it are blurred.
- `groupPhoto` in `launch.ts` shows `held/photos/team.webp` in "It started with a drone".
- Wing names on the site: W1 is the smooth wing, W2 is the rough one. In the data files the rough wing is called `rough`.
