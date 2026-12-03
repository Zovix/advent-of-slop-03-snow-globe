# Snow globe — Day 3, Advent of AI Slop

[Live page](https://zovix.github.io/advent-of-slop-03-snow-globe/) · [Day 3 on the calendar](https://advent-of-slop.quesma.com/day/3/)

A snow globe of a small town at dusk: a church with a spire, pyramid-roofed houses with the windows lit, conifers
with snow on them, a streetlamp, a snowman. Grab the glass and rattle it — the snow goes up in a cloud, catches an
eddy, whirls around the inside of the globe and then drifts down into a pile that grows on the floor. Let go mid-shake
and the glass keeps rattling on its own for a second or two.

Made with Three.js. No framework, no external assets, no server.

## How it works

- **The glass** is a `MeshPhysicalMaterial` with `transmission: 1`, lit by an environment map painted on a canvas.
  One trap worth writing down: on a transparent canvas, three clears its transmission target with **white at half
  alpha**, so a sphere with nothing behind it refracts a milky veil over the whole globe. The page paints a night sky
  into `scene.background` (also a canvas) and the glass goes properly clear.
- **The shake** is a damped spring that the pointer pulls on: taut while held, loose enough to overshoot a couple of
  times when released.
- **The flakes** (2,200 of them, fewer on phones) are simulated on the CPU in **the globe's own reference frame**.
  That is what makes a shake read: tipping the glass tips gravity, and the glass's acceleration arrives as a fictitious
  force that sloshes the whole field, so flakes pile against the downhill side and get left behind when it snaps back.
  On top of that: Stokes drag, a swirl of the water taken from `gravity × push` plus whatever spin the glass was
  twisted by, a cheap wiggle field for turbulence, and a height field on the floor that grows as flakes land, so the
  drift builds up where the snow actually fell.
- Two numbers keep that believable. Flakes are buoyant enough that their terminal fall speed (0.09) sits well under
  the speed a shake drives through the water, or the cloud never reaches the top of the globe; and the swirl is given
  angular momentum — spun up fast, decaying over several seconds — because a globe keeps churning after your hands
  stop, and a swirl that tracks the hand exactly dies the moment you let go.
- A `Shake it` button and Enter on the canvas do the same thing as a fling, for anyone who cannot drag.

## Sources

Everything is drawn in code; nothing is loaded.

- [three.js](https://threejs.org/) r0.187.0 ([MIT](https://github.com/mrdoob/three.js/blob/dev/LICENSE)), the only
  dependency.
- Sky, star field, snowflake sprites, the reflection panorama and the lettering on the nameplate are all painted with
  Canvas 2D at startup. [`public/favicon.svg`](public/favicon.svg) is hand-written SVG.
- Tooling used to check the page, not shipped: system Chromium with
  [`puppeteer-core`](https://github.com/puppeteer/puppeteer) ([Apache-2.0](https://github.com/puppeteer/puppeteer/blob/main/LICENSE))
  in [`scripts/`](scripts) — screenshots at desktop and phone sizes, and A/B probes of the glass material.
- [Day 3 of Advent of AI Slop](https://advent-of-slop.quesma.com/day/3/) for the brief, and the
  [template](https://github.com/QuesmaOrg/advent-of-slop-template) this sits on.

## How it was made

One session of the coding agent **pi**, with **Qwen 3.8 Flash Next (NVIDIA-NVFP4)** doing the
editing — 118 assistant turns, about **10.4M tokens** (10.2M of it cache reads, 113k output).

The loop was: build, drive the page in headless Chromium, screenshot it, look at the image, fix what was wrong. That
caught things no amount of reading the code would — the plaque lettering sinking into the curved pedestal, brass
collars buried inside the turn of the base, a drift that never accumulated because the settle threshold sat below the
terminal fall speed, and the white transmission veil above.

Screenshots could not judge the physics, though, so the flake field grew a `stats()` read-out and
[`scripts/cloud.mjs`](scripts/cloud.mjs) tracks the cloud after a rattle — its peak height, the share reaching the
upper globe, how fast it settles. That is what found the two real bugs: flakes were 10× too heavy for a shake to lift
them, and the glass wall applied its friction *per frame* (about e^−15 per second), which glued flakes to the side of
the globe so they hung there instead of sliding down to the floor. Cloud height above `y = 0.45` went from 20% of the
flakes to 43%, and the drift now actually builds. The `?debug=1` query parameter hands the Three.js scene to
`window.__globe` — including live shake telemetry — for exactly this kind of poking.

## Running it

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck + build to dist/
```

Pushing to `main` publishes to GitHub Pages with the workflow in [`.github/workflows/pages.yml`](.github/workflows/pages.yml).
Details for agents: [AGENTS.md](AGENTS.md).
