---
name: change-summary
description: The short, visual change summary the owner gets after every change. One picture that fits a phone screen, before and now, in the same layout every time. Use at the end of every change to the app, before the closing message, and when asked what changed.
---

# Change summary

Every change ends with this picture. The owner reads it on the phone, in a few seconds.

    node .claude/skills/change-summary/card.mjs card.json change.png

Keep `card.json` and all pictures in a folder outside the repo.

## 1. Pictures of before and now

The check takes a picture of every screen, so run it on both versions:

    git worktree add --detach <folder>/old origin/main
    node <folder>/old/.claude/skills/verify/verify.mjs <folder>/before
    node .claude/skills/verify/verify.mjs <folder>/now
    git worktree remove <folder>/old

If the change is already in `main`, take the last commit before it instead of `origin/main`.

## 2. card.json

    {
      "title": "Long names fit",
      "date": "January 13",
      "state": "waiting",
      "score": { "what": "Screens that pass the check", "before": 85, "now": 92, "of": 92 },
      "pictures": [
        { "text": "The name stays clear of the buttons", "before": "before/se-16-north-2025.png", "now": "now/se-16-north-2025.png", "crop": [0, 0, 375, 120] }
      ],
      "also": ["The radar works without a forecast"],
      "renamed": [["Rain", "Chance of rain"]],
      "left": ["Names longer than 40 letters"]
    }

| Part | What goes in |
| --- | --- |
| `title`, `date` | What changed, in one line, and the day. |
| `state` | `waiting` until it is merged, `live` once GitHub has published it. |
| `score` | Only when one number says it best. |
| `pictures` | The ones that matter most, 3 at the most. `crop` is left, top, width and height in the points of the phone: only the part that changed. Add `cropNow` if that part moved, and `"clock": true` to draw in the clock of the iPhone. Something new has no `before`. |
| `also` | The rest, one line each. |
| `renamed` | Words that read differently now: from, to. |
| `left` | What is still wrong, or was left out. Never hide it. |

Only the title, the date and the state have to be there. Paths start at the folder of `card.json`.

## 3. Look at it, then send it

The tool refuses what doesn't fit one phone screen. Then leave something out. Look at the picture, send it in the chat, and write
no more than a few lines under it: what a picture can't say, and your question if you have one. Plain words, no file names.

After the merge, send the small one: only the title, the date and `"state": "live"`.

It needs Playwright and its Chromium, like the check.
