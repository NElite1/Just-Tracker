# Design

How Just-Tracker looks, and the rules for adding to it. Every value lives in `frontend/src/styles/tokens.css`; this
file says what they mean. [PRODUCT.md](PRODUCT.md) says who the app is for.

## The idea

Every goal is a **lane** that fills from the left. One lane answers three questions at once:

- **Done?** Green with a check.
- **How far?** The filled part, and the percentage at its start.
- **Late?** Two short "Now" marks show how much of the week, month or year has passed. When a goal has come less far
  than the days before today, the stretch from its edge to Now is tinted in the period's color.

No stat cards, no progress rings, no gradients, glass or glow. Flat color, like a printed timetable.

## Color

Each color says one thing, the same by day and by night:

| Says | Colors | Used for |
| --- | --- | --- |
| When | day sky `--day`, week blue `--week`, month violet `--month`, year pink `--year` | period marks, Now marks, the behind tint (`-soft`), today's tile, the week board |
| How it goes | green `--good`, amber (`--warm-lane`, `--warm-front`), red `--bad` | lanes, check marks, the year grid (`--heat-*`), missed aims |
| What is pressed | plum `--picked` (pale plum at night) | main buttons, switches, the picked choice |
| Part of life | `--finance`, `--nutrition`, `--sport`, `--education`, `--family` | the tracker pages only, where nothing is done, late or missed |

- Green is never a button. It only ever means something the person did.
- The bar on top is plum `#2b2050` in both modes. The night ground is plum-tinted too (`--canvas` `#0f0b1a`).
- A hue has up to three steps: the name is text or a mark, `-soft` a quiet ground for it, `-lane` the fill of a lane
  under ink, `-front` its leading edge.
- Contrast is checked for every pair in use: text 4.5:1, marks 3:1, in both modes.

## Shape and type

- One font, Onest. The day's percentage and title are the largest words on a page (2.25rem and 1.625rem).
- Figures are tabular where they line up in columns (counts, times) and proportional where they stand alone (day tiles,
  the stepper).
- Corners: panels 16px, lanes 10px, buttons 8px. A panel's corner is a lane's plus the space between them.
- Plus and minus on a lane are solid keys in the lane's own color, so no edge or mark runs through them. A minus with
  nothing to take away is invisible and keeps its place.

## Layout

- **Laptop:** the year on top, then Today with the week strip, the missed aims and Coming up on the left, and the
  week, month and year on the right.
- **One column** (up to 1103px, phones and tablets): Today first, then missed aims, the year, the other periods and
  Coming up. Sections move to a bar at the bottom below 640px.
- **Plan in a narrow window:** the list first, the form on its own view. A half-written goal survives a look at the
  list.
- Content stays inside the bar's tabs at every width from 320px: first the demo's words go, then the tab icons, then
  the app's name.

## Motion

- A lane's fill slides to its new edge (600ms); the check is drawn after the disc.
- When the last goal of a day is done, one light runs down the lanes.
- All of it stops when the device asks for less motion.

## Adding something

- A new screen uses `.page`, `.panel` and the existing buttons; no new colors unless they fit a row of the table above.
- Anything about one period gets `data-period`, which sets `--hue` and `--hue-soft`.
- A new pair of colors goes into the contrast check before it ships.
