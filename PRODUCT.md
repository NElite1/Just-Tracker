# Product

<!-- impeccable:product-schema 1 -->

Facts come from the README, the code and the owner's own decisions. Anything marked *(assumed)* was worked out by
Claude on 2026-12-18 while nobody could answer, and is waiting for the owner's yes or no.

## Platform

web

## Users

One person who wants to keep their own promises: drink water, read, train, call their parents. They plan goals once in
a while and log them many times a day, mostly on a phone, also on a laptop with the window left open *(assumed: phone
first for logging, laptop first for planning)*. Evening is when most of the ticking off happens *(assumed, from the
evening check that is on by default)*.

## Product Purpose

Just-Tracker keeps goals for a day, a week, a month and a year side by side, and turns every finished day greener in a
grid of the whole year. It works when the person opens it, sees what is left, logs it in one tap and closes it.

## Positioning

Four horizons at once, with partial progress counted: 5 of 8 glasses is 63% of a goal, not a miss. Everything lives on
the person's own devices: no account, no server, no tracking. Two devices mix their data directly over the same Wi-Fi.

## Operating Context

- An installed web app on phones and computers, and an ordinary page at https://nelite1.github.io/Just-Tracker/.
- Apps to download for Android, Windows and Linux: the same web app in a window of its own, with its own data. They never
  look for updates by themselves.
- It also opens from disk with a double-click, and works without internet.
- Day and night modes. Auto follows the device.

## Capabilities and Constraints

- Sections: Overview, Plan, Trackers, Achievements, Reminders, Check, Profile, Settings. First use starts at Welcome.
- A day's green comes from daily goals only. The year is shown split by month or as one strip, like GitHub's: the person
  chooses. So is a calendar year or the last 12 months. It can be saved as a
  picture, which never names goals or the person.
- A daily goal can have a start and a finish, and another time on some weekdays. It is listed by its start and reminds
  then. Week, month and year goals have no time, as they have no day.
- A goal for one date that was missed may be moved once. There are no other ways to put it off.
- Streaks were offered and turned down.
- The trackers for finance, nutrition, sport, education and family are not built. Their pages offer starter goals and
  say so.
- Reminders ring only in the installed app and the Windows and Linux app, while it runs. The Android app has none yet and
  says so.
- React with plain CSS and custom properties. One font and one icon set, both shipped with the app.

## Brand Commitments

- The name Just-Tracker. Its text is the logo until the owner uploads a real one.
- Profile says, in the owner's words, that this is a totally legit app and that all of its code is open and accessible for
  everyone.
- Plain, short English without jargon. Buttons say what they do.
- The owner allowed new and more detailed colors on 2026-12-18. The meaning of the colors stays: green is done, orange
  is under way, red is missed or deleted.
- Also on 2026-12-18 the owner asked for solid, saturated colors instead of pale ones, at least green and red, and for
  no purple: the bar, the night background and the main buttons are neutral near-black (near-white buttons by night).

## Evidence on Hand

- `?demo` in the address shows an invented person's year and a half. It is always labelled as a demo.
- There are no customers, numbers or quotes to show, and none may be invented.

## Product Principles

1. What is left today comes first. Everything else waits behind it.
2. One tap logs. Planning may take longer, logging may not.
3. Partial progress counts, and a bad day is stated plainly, without guilt.
4. Never ask for an account, a network or trust. The data is the person's own.
5. Honest about what is not built or does not work on this device.

## Accessibility & Inclusion

- Keyboard for everything, including the year grid. WCAG AA contrast in both modes.
- Color is never the only sign: states also have words, numbers or a check mark.
- Less movement when the device asks for it.
