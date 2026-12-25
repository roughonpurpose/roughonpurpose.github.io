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
