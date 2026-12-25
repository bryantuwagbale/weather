# Weather

A web app for the iPhone: the weather, and what to wear in it. Plain HTML, CSS and JavaScript, no build step, no packages, no keys. `README.md` says what is in it, where the weather comes from, and which file does what.

## Run

Serve the folder and open http://localhost:8000:

    python3 -m http.server 8000

## Check

After each change, use the `verify` skill, or run it by hand:

    node .claude/skills/verify/verify.mjs

It opens the app at iPhone size on a saved sample forecast, goes through every screen, and fails on errors and cut-off text. Fix what it finds before you ship.

## Ship

`main` is live: GitHub Pages publishes it to https://bryantuwagbale.github.io/weather/. So work on a branch and open a pull request.

Before each push, so that phones pick up the change:

    node tools/stamp.mjs

It writes the list of files and a new version into `sw.js`. Commit that file with the change.

## Show

End every change with the `change-summary` skill: one picture that fits a phone screen, before and now, in the same layout every time, and no more than a few lines of text under it.
