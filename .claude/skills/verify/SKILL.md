---
name: verify
description: Checks the weather app by itself. Opens it at iPhone size on a saved sample forecast, goes through every screen, and fails on errors, empty screens and cut-off text. Use after any change to the app, before a commit or a push, and when asked if the app works.
---

# Check the app

    node .claude/skills/verify/verify.mjs [folder for the pictures]

It takes about 40 seconds and needs no server and no connection: the files of the app come from this repository, the weather from `sample/`.

| It ends with | What that means |
| --- | --- |
| 0, `PASSED` | Nothing found. |
| 1, `FAILED` | A list of what to fix for each phone, with the screen where it showed up first. |
| 2 | It could not start: Playwright is missing. See the end of this page. |

## What it looks at

2 phones: the smallest iPhone in Safari, and a new one from the Home Screen. On each it goes through the first start, Today (all 4 buttons, every hour, every day open, down to the end), the alerts, the radar, each year, the places and settings, both units, a slow connection, no answer from the services, and the sky in motion. It takes a picture of each screen and looks for:

- **Errors**: whatever the app throws, errors and warnings in the console, missing files, a step that does not work, an empty screen.
- **Cut-off text**: text that ends in "…", is cut by its box or by the edge of the screen, sticks out of its box, lies on other text, or stays hidden behind a bar. Text that can be scrolled into view is fine.

## What to do with it

1. Fix the app, not the check. If a finding is a false alarm, say why before you change a rule in `cut-text.mjs`.
2. Open the pictures of the screens you changed, on both phones. The rules do not see white text on a white sun, or what simply looks wrong.
3. Run it again until it says `PASSED`. Only a run after the last change counts.

## When the app grows

- A new screen or state: add a `step` to `walk` in `verify.mjs`.
- "The sample has no …": the app asks for something new. Add it to the files in `sample/`, as that service would send it. A new service also needs a line in `answer` in `verify.mjs`.

## The sample

2 made-up places on Tuesday, January 13, 2026, picked to be hard on the app. This is not real weather. Each entry is what one service would send.

- `international-falls.json`: a long name, snow, 3 alerts, 38° down to -38°, a storm with 68 mph. And a town with one long word for a name.
- `alice-springs.json`: outside the US, 52° up to 113°, 4 outfits in a day, thunderstorms, a sunset right at the end of the hours.

## What it cannot tell

- It runs in Chromium, not in Safari. Where the font of the iPhone is missing it uses Inter, which is a little wider: what is 1 or 2 px too wide here may fit on the phone.
- It never asks the real services, so it does not notice when one of them changes.

## What it needs

Playwright and its Chromium. Claude Code on the web has both. On your own computer, once:

    npm install -g playwright
    playwright install chromium
