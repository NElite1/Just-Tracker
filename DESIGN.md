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
| What is pressed | ink `--picked`: near-black by day, near-white by night | main buttons, switches, the picked choice |
| Part of life | `--finance`, `--nutrition`, `--sport`, `--education`, `--family` | the tracker pages only, where nothing is done, late or missed |

- Green and red are solid and saturated, never pale. The owner asked for this on 2026-12-18.
- Green is never a button. It only ever means something the person did.
- Everything that says nothing is neutral gray: no purple. The bar is near-black `#202022` in both modes, and the night
  ground is a near-black that is not quite black (`--canvas` `#171719`).
- A hue has up to three steps: the name is text or a mark, `-soft` a quiet ground for it, `-lane` the fill of a lane,
  `-front` its leading edge.
- A lane under way shares the ink of the empty lane, so its amber is light by day and deep by night. A reached lane is
  solid green (`--good-lane`) and a missed one solid red (`--bad-lane`, with `--bad-deep` for what was done), the same in
  both modes, with their own white ink (`--on-good-lane`, `--on-bad-lane`). On those, the check, cross, Now marks and
  focus rings are drawn in that ink.
- Today's goals with a time say where they stand: **Now** on solid day sky (`--day`), **Next** on its soft ground
  (`--day-soft`), **Time passed** in plain secondary ink. Never red: the day isn't over.
- A day tile fills with light green (`--good-part`) and turns solid green once the day is full, like the year grid.
- Contrast is checked for every pair in use: text 4.5:1, marks 3:1, in both modes.

## Shape and type

- One font, Onest. The day's percentage and title are the largest words on a page (2.25rem and 1.625rem).
- Figures are tabular where they line up in columns (counts, times) and proportional where they stand alone (day tiles,
  the stepper).
- A time range is written "06:00–07:00" in rows and chips and "06:00 to 07:00" in sentences. `TimeSpan` reads the short
  one out as the long one.
- Corners: panels 16px, lanes 10px, buttons 8px. A panel's corner is a lane's plus the space between them.
- Plus and minus on a lane are solid keys in the lane's own color, so no edge or mark runs through them. A minus with
  nothing to take away is invisible and keeps its place.

## Layout

- **Laptop:** the year on top, then Today with the week strip, the missed aims and Coming up on the left, and the
  week, month and year on the right.
- **The year table** has two layouts with the same cells in the same order: split, with a gap between months, and
  collapsed, one strip of weeks with each month's name over the week of its 1st. Only `data-layout` in `year-grid.css`
  tells them apart. Where a row is too narrow, both break into two rows of six months; nothing scrolls sideways.
- **The year as a picture** (`yearPicture.js`) is always one row, in the page's mode and layout, with colors from the
  tokens. It shows no goal names and no profile name, and says "Demo" for the demo.
- **Coming up:** every day is the same row, a date tile ("Wed" over "30 Dec", never a year) and one box per aim with the
  time in its own column. Tile and closed box are equally tall. A day shows all of
  its aims, also the ones for every day, here and on the week board; a later day with more than three folds into one line. What is only for one date says so in words, too.
- **Get the app** in Profile: one box per system, the one for this device first and with the only main button. What each
  file can't do yet stands in its box, before the download. Below a line: that the code is open, and where to read it.
- **One column** (up to 1103px, phones and tablets): Today first, then missed aims, the year, the other periods and
  Coming up. Sections move to a bar at the bottom below 640px.
- **Plan in a narrow window:** the list first, the form on its own view. A half-written goal survives a look at the
  list.
- Content stays inside the bar's tabs at every width from 320px: first the demo's words go, then the tab icons, then
  the app's name.
- Goals with a time come before the ones without, in order of time, in every list of daily goals. Done goals stay where
  they are, so nothing moves under a finger.

## Motion

- A lane's fill slides to its new edge (600ms); the check is drawn after the disc.
- When the last goal of a day is done, one light runs down the lanes.
- All of it stops when the device asks for less motion.

## Adding something

- A new screen uses `.page`, `.panel` and the existing buttons; no new colors unless they fit a row of the table above.
- Anything about one period gets `data-period`, which sets `--hue` and `--hue-soft`.
- A new pair of colors goes into the contrast check before it ships.
