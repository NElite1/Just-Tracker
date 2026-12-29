# Just-Tracker

A personal life tracker that works like a dashboard. You plan goals for a day, a week, a month or a year, log what you
did, and watch the year turn green. Everything stays on your own devices and works without internet.

It has no server and no account. Use it as a website, install it from the browser, or download it as an app for Android,
Windows or Linux. All of its code is open and free for everyone (MIT license).

## Install it

Open **https://nelite1.github.io/Just-Tracker/** and install it from there:

- **Android, Chrome or Edge on a computer:** tap **Install** at the top of the app, or Install in the browser's menu.
- **iPhone and iPad:** tap Share in Safari, then **Add to Home Screen**. The app shows the same steps under Install.

### Or download it as an app

[Profile > Get the app](https://nelite1.github.io/Just-Tracker/#/profile) has the files, and so does the
[newest release](https://github.com/NElite1/Just-Tracker/releases/latest):

| Device                            | File                     | Good to know                                                   |
| --------------------------------- | ------------------------ | -------------------------------------------------------------- |
| Android 8 or newer                | `Just-Tracker.apk`       | A test version, without reminders yet                          |
| Windows 10 or newer               | `Just-Tracker-Setup.exe` | Windows warns about an unknown publisher: no paid certificate  |
| Ubuntu, Debian, Mint (64-bit PC)  | `Just-Tracker.deb`       | `sudo apt install ./Just-Tracker.deb`, or open the file        |

- **It starts empty.** The app keeps its own data, apart from the browser. Save your data file on the website and open it
  in the app.
- **It doesn't look for updates**, so it never goes online by itself. Its own Profile shows the version and links to the
  newest one.
- **Android, for now:** a newer version can't be installed over an older one. Save your data file, uninstall, install the
  new version and open the file.
- **You don't have to take our word for it.** GitHub builds the files from this code
  ([apps.yml](.github/workflows/apps.yml)) and signs a public proof of it. Check a file with
  `gh attestation verify Just-Tracker.apk --repo NElite1/Just-Tracker`.

### Either way

Installed, it opens from its own icon, works without internet, and a long press on the icon jumps to Today, Plan or
the Week board. A new device starts with a welcome screen: start fresh, copy everything from your other device, or open
your file.

**Your data and your file.** Everything is kept in the app on your device and stays after it is closed. Profile > Your
data file saves all of it as one JSON file, your own copy to keep or move to another device:

- **Saving again replaces your older file** in the downloaded apps, and in Chrome or Edge on a computer. The first time
  you pick a place, after that Save file writes to the same file. "Save to another place" picks a new one. If the file is
  gone, it asks again.
- Phone browsers, Firefox and Safari don't let a website replace a file, so there every save makes a new one. On a phone
  it goes through the share sheet where the phone allows it, otherwise it downloads.
- **What never replaces your file:** the demo, and "Save this device first" when you open another file. After Delete
  everything or opening a file, the next save asks for a place again.
- In Chrome or Edge on a computer, **Link a file** keeps one file up to date with every change.
- If no file was saved for 7 days, Overview reminds you.
- Installed from the browser, it opens a Just-Tracker file from the computer's files, and on Android a file shared to it.
  The downloaded apps open one with Open file.

Data on an iPhone is safest when the app is added to the Home Screen: Safari may clear websites that were not used for a
while, but not installed apps.

## Reminders

The bell at the top opens Reminders. They work in the **installed app** and in the
Windows and Linux app, not yet in the Android app, after you turn on "Notify on this device". Each
device decides for itself, so a phone can ring while a laptop stays quiet. The times are part of your data and the same
on all synced devices.

- **Goals with a time:** give a daily goal a start in Plan, such as "Be at work" at 10:00. It reminds you at the start.
- **My own reminders:** any text, time and weekdays, such as "Start workout" at 23:00.
- **From the app:** an evening check (on, 21:00), a morning plan and a week review (both off until you turn them on).

A goal that is already done doesn't ring, and the evening check stays silent when everything is done.

**The Today notification** keeps today's goals in your notifications, updated without a sound:

```
3 of 6 done today
▸ Drink water 5/8
10:00 Be at work
23:00 Workout
[ +1 ]   [ Next ▸ ]
```

The first button logs the marked goal, Next marks another one, and a tap opens the goals with large buttons. Swiped
away, it comes back the next day or with the next check. The app's icon shows how many of today's goals are open, where
the device allows it: a number on Windows, Mac and iPhone, a dot on Android.

**When they ring.** There is no server that could wake the app, so it has to be running:

|                                         | Reminders at their time             | Buttons on the Today notification |
| --------------------------------------- | ----------------------------------- | --------------------------------- |
| Computer: open or minimized             | Yes                                 | Yes, not in the downloaded app    |
| Computer: window closed                 | No                                  | While the browser itself runs     |
| Phone: on the screen                    | Yes                                 | Yes                               |
| Phone: left, still in recents           | Only until the phone pauses the app | Yes                               |
| Phone: closed, or removed from recents  | No                                  | Yes                               |

Chrome and Edge wake an installed app now and then, at times they choose, and it catches up on an evening check then.

An iPhone needs the app on the Home Screen and may show notifications without buttons. A tap then opens the goals.

## Sync two devices

Profile > My devices brings a phone and a laptop to the same progress. Connect both to one Wi-Fi or hotspot and open
Just-Tracker on both.

- **With a code:** one device shows 8 letters and numbers, you type them on the other. This needs a few KB of internet,
  only so the devices can find each other.
- **With QR codes:** works without any internet. Each device scans the other once, so both need a camera.
- **The next time** press Sync on both, no code needed. Overview reminds you when a device was not synced for 7 days.

Both devices end up with everything from both. If the same thing was changed on both, the later change wins, and what
was deleted stays deleted. Undo last sync takes it back on this device for 7 days.

**Two people don't mix by accident.** The first time two devices meet, both ask before anything is copied. If the names
in the two profiles differ, both show a warning instead, also later on. After such a sync the app asks whether to use one
name on both or keep the two. Undoing a first sync also forgets the other device.

**What others can see.** Your data goes straight from one device to the other, encrypted, and never through a server.
With a code, public [Nostr](https://nostr.com) relays pass on an encrypted hello. They see your internet address, but
not the code, your name or your data. With QR codes nothing leaves your network.

**If it doesn't connect:** some guest and office networks keep devices apart. Use a phone's hotspot, or QR codes.

## Run it yourself

**The quick way.** Double-click `frontend/dist/index.html`. If the `dist` folder is missing, build it first (see below).

**As an installed app.** You need [Node.js](https://nodejs.org) 24, or 22.22 and newer.

```
cd frontend
npm install
npm start
```

Open <http://localhost:4173> and choose "Install" in the address bar of Chrome or Edge. From then on the app has its own
window and opens offline, even when `npm start` is not running.

**With example data.** Add `?demo` to the address, such as <http://localhost:4173/?demo>. Nothing you do there is saved.

> **Choose one way and stay with it.** A browser keeps data separately for every address, so the double-clicked file,
> `localhost:4173` and `localhost:5173` each have their own goals. To move between them, use Profile > Your data file:
> save the file in one, open it in the other.

**The Windows or Linux app.** Build the web app first, then run in `desktop`:

```
npm install
npm start           # opens the app
npm run build       # makes the .deb or .exe in desktop/dist, for the system you are on
```

**The Android app.** You need a JDK 21 and the Android SDK, such as from Android Studio. In `frontend` run
`npm run build` and `npx cap sync android`, then in `android` run `./gradlew assembleRelease`.

## Work on it

Run these in `frontend`:

| Command           | What it does                                              |
| ----------------- | --------------------------------------------------------- |
| `npm run dev`     | Starts <http://localhost:5173> and reloads as you edit    |
| `npm test`        | Runs the tests                                            |
| `npm run lint`    | Checks the code for mistakes                              |
| `npm run build`   | Builds the finished app into `dist`                       |
| `npm start`       | Builds it, then serves it at <http://localhost:4173>      |

`frontend/index.html` is the page the build starts from. Opened by itself it only explains how to build the app. The
page for users is `frontend/dist/index.html`.

## How progress is counted

- **A goal's lane** fills from the left: what you logged in its period, divided by its number. Orange is under way, green
  is reached, red means the period ended first.
- **The two short "Now" marks** on a week, month or year goal show how much of that time has passed. When a goal has come
  less far than the days before today, the stretch up to now is tinted: that much is still to be caught up with.
- **A day's cell** is the average of that day's daily goals: 5 of 8 glasses counts as 63%. Work on a longer goal alone
  gives the lightest green, so an active day is never empty.
- **The year table** is split by month or collapsed into one strip of weeks: the two small buttons above it switch, and
  this device remembers which. The arrow after the current year, or "Last 12 months" in the sidebar, shows this month and
  the eleven before it, so the table isn't empty in January. The picture button saves the table as an image, without
  goal names or your name. It is made on your device.
- **Coming up** on Overview shows all daily aims of the next three days, and a button shows the rest of the week. A later
  day with more than three aims starts as one line: tap it to open. Tap an aim to see its days and your notes, or to
  edit it.
- **The past stays true.** A changed number counts from the current period on. Stopping a goal keeps what you did.
  Deleting a goal removes its progress too, and asks first.
- **Daily aims pick their days**: every day, some weekdays (Programming every Monday), or one date (start a book on
  16 December). A weekday aim counts only on its weekdays, so other days are not marked down for it.
- **Daily aims can have a time**: a start, a finish if you like, and another time on some weekdays (a workout from 06:00
  to 07:00, on Saturdays at 09:00). See below.
- **A one-date aim can be moved once.** If its day passes undone, Overview offers to do it today or on a picked day.
  After one move it stays put.

## Goals with a time

Goals with a time come first, in the order of the day, and the ones without follow. It is the same order on Overview, in
Plan, on the week board, on the Check page and in the Today notification. A done goal keeps its place.

- **Type it into the aim.** "Street workout at 6 am", "Read 22:00" or "Work from 9 to 5 pm" fills in the time and leaves
  the rest as the aim. Undo takes it back. A plain number counts only after "at" or "from" at the very end.
- **Now, Next and Time passed** stand beside the times of today's open goals.
- **Overlaps.** While you plan, the form says which goals run at the same time. It is only a hint. Goals without a finish
  are not compared.
- **Through the night.** A finish before the start is on the next day, such as sleep from 23:00 to 07:00.

## The colors

Every color says one thing, the same by day and by night:

- **When:** today is sky blue, the week blue, the month violet, the year pink.
- **How it goes:** green is done, orange is under way, red is missed or deleted. Green and red are solid, not pale. Buttons are
  near-black (near-white at night), so green is only ever something you did.
- **Everything else** is neutral gray, with a near-black bar in both modes.
- **What part of life:** finance, nutrition, sport, education and family have their own color, on their own pages only.

They are all in `frontend/src/styles/tokens.css`. [DESIGN.md](DESIGN.md) holds the rules for adding something new, and
[PRODUCT.md](PRODUCT.md) says who the app is for and what it must never do.

## Where things are

```
frontend/
  index.html             the page, and the day or night choice before it is drawn
  vite.config.js         build, offline use, ports
  public/                app icons
  src/
    main.jsx             starts the app
    sw.js                the service worker: offline use, files shared to the app, presses on notifications
    routes.jsx           which address opens which section
    styles/              colors, type, buttons and fields for both modes
    lib/                 dates, progress, text, photos (no screens in here)
    data/                the data, every change to it, saving, mixing two devices, your data file, the demo
    reminders/           what reminds when, what it says, and what the buttons on a notification do
    sync/                connecting two devices by code or QR, what they say to each other, the sync dialog
    shell/               navbar, both sidebars, settings, logo, welcome, installing, updates
    ui/                  parts used by several sections: lane, check mark, dialog, message
    sections/            overview, plan, trackers, achievements, profile, reminders, check
```

The apps are the same web app in a window of their own, so nearly everything is changed in `frontend`:

```
android/                 the Android app, made with Capacitor
  try-app.py             uses the app in an emulator, on GitHub
  app/src/main/java/     the screen, the back button, and saving a file
desktop/                 the Windows and Linux app, made with Electron
  main.js                the window, and what the page is allowed to do
```

Each section keeps its page, its left sidebar and its styles together. Tests sit beside what they test, and
`src/app.test.jsx` and `src/reminders.test.jsx` use the whole app the way a person does.

**Your logo.** The name is the logo for now. Replace it in `src/shell/Logo.jsx`, and the icons in `public/`
(`icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` with some empty space around the drawing,
`apple-touch-icon.png` at 180 px with no rounded corners, and the `shortcut-*.png` icons at 96 px).

**Putting it online.** Each push to `main` runs `.github/workflows/deploy.yml`: lint, tests, build, then GitHub Pages.

**Publishing the apps.** Raise the version with `npm version 0.3.0 --no-git-tag-version` in `frontend`. Once that is on
`main`, `.github/workflows/apps.yml` builds all three apps and publishes them as a release. Pushes that don't change the
version publish nothing. On a pull request it only builds them, to try out.

**Adding a server later.** Only `src/data/storage.js` knows where data is kept. Give `StoreProvider` another object with
the same `load`, `save`, `isBehind` and `onChange`, and the rest of the app stays as it is.

## The data

One JSON document, the same in the browser and in the file made by Profile > Your data file. Percentages are never
stored, only calculated. The list of synced devices, the copy for undo and whether a device notifies are kept apart and
never in the file.

```jsonc
{
  "version": 5,
  "profile": { "name": "", "photo": null, "gender": null, "birthdate": null, "bio": "" },
  "settings": { "weekStart": "monday", "evening": "21:00", "morning": null, "week": null }, // null: no such reminder
  "goals": [
    {
      "id": "g1",
      "aim": "Read",
      "period": "day",                                    // day, week, month or year
      "numbers": [{ "from": "2026-12-14", "value": 20 }], // a new entry each time the number changes
      "unit": "pages",
      "details": "",
      "repeats": true,                                    // false: counts for one period only
      "weekdays": null,                                   // daily goals: [1, 3] counts on Mon and Wed, null every day
      "times": [                                          // daily goals, [] without a time. It reminds at the start
        { "start": "21:30", "end": "22:00", "weekdays": null }, // the usual time. "end" can be null
        { "start": "09:00", "end": null, "weekdays": [6] }      // instead of it on Saturdays
      ],
      "startsOn": "2026-12-14",
      "movedFrom": null,                                  // a one-date aim moved once: its first date
      "stoppedOn": null
    }
  ],
  "log": { "2026-12-14": { "g1": 12 } },                  // day, goal, amount
  "stories": [
    { "id": "s1", "date": "2026-12-14", "title": "", "text": "", "photoIds": ["p1"], "goal": null }
  ],
  "reminders": [                                          // the user's own, not goals
    { "id": "r1", "text": "Start workout", "at": "23:00", "weekdays": null }
  ],
  "photos": { "p1": "data:image/webp;base64,..." },
  "changed": {                                            // when things last changed, in ms, for mixing two devices
    "goals": { "g1": 1797530217000 },
    "stories": {},
    "reminders": {},
    "log": { "2026-12-14": { "g1": 1797530217000 } },     // a time without an amount: it was taken back
    "profile": { "name": 1797530217000 },
    "settings": {},
    "deleted": {}                                         // goals, stories and reminders that are gone, so they stay gone
  }
}
```

## Not built yet

- Reminders in the Android app. Next: the phone itself keeps the times, so they ring while the app is closed.
- A lasting key for the Android app, so that a new version can be installed over the old one.
- Apps for iPhone and Mac. There it is installed from the browser.
- Reminders in the browser version. For now only the installed app has them.
- The trackers for finance, nutrition, sport, education and family. Their pages offer goals to start from.
- Syncing by itself in the background, or when the devices are not on the same network.
- The Python server and accounts.
