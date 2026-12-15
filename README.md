# Just-Tracker

A personal life tracker that works like a dashboard. You plan goals for a day, a week, a month or a year, log what you
did, and watch the year turn green. Everything stays on your own device and works without internet.

This is the first version: a web app for desktop browsers, with no server.

## Open it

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
> `localhost:4173` and `localhost:5173` each have their own goals. To move between them, use Profile > Share: save the
> file in one, open it in the other.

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

- **A goal's circle** is what you logged in its period, divided by its number. Orange is under way, green is reached, red
  means the period ended first.
- **A day's cell** is the average of that day's daily goals: 5 of 8 glasses counts as 63%. Work on a longer goal alone
  gives the lightest green, so an active day is never empty.
- **The past stays true.** A changed number counts from the current period on. Stopping a goal keeps what you did.
  Deleting a goal removes its progress too, and asks first.
- **Daily aims pick their days**: every day, some weekdays (Programming every Monday), or one date (start a book on
  16 December). A weekday aim counts only on its weekdays, so other days are not marked down for it.
- **A one-date aim can be moved once.** If its day passes undone, Overview offers to do it today or on a picked day.
  After one move it stays put.

## Where things are

```
frontend/
  index.html             the page, and the day or night choice before it is drawn
  vite.config.js         build, offline use, ports
  public/                app icons
  src/
    main.jsx             starts the app
    routes.jsx           which address opens which section
    styles/              colors, type, buttons and fields for both modes
    lib/                 dates, progress, text, photos (no screens in here)
    data/                the data, every change to it, saving, the Share file, the demo
    shell/               navbar, both sidebars, settings, logo
    ui/                  parts used by several sections: circle, dialog, message
    sections/            overview, plan, trackers, achievements, profile
```

Each section keeps its page, its left sidebar and its styles together. Tests sit beside what they test, and
`src/app.test.jsx` uses the whole app the way a person does.

**Your logo.** The name is the logo for now. Replace it in `src/shell/Logo.jsx`, and the icons in `public/`
(`icon.svg`, `icon-192.png`, `icon-512.png`, and `icon-maskable-512.png` with some empty space around the drawing).

**Adding a server later.** Only `src/data/storage.js` knows where data is kept. Give `StoreProvider` another object with
the same `load`, `save` and `onChange`, and the rest of the app stays as it is.

## The data

One JSON document, the same in the browser and in the file made by Profile > Share. Percentages are never stored, only
calculated.

```jsonc
{
  "version": 2,
  "profile": { "name": "", "photo": null, "gender": null, "birthdate": null, "bio": "" },
  "settings": { "weekStart": "monday" },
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
      "startsOn": "2026-12-14",
      "movedFrom": null,                                  // a one-date aim moved once: its first date
      "stoppedOn": null
    }
  ],
  "log": { "2026-12-14": { "g1": 12 } },                  // day, goal, amount
  "stories": [
    { "id": "s1", "date": "2026-12-14", "title": "", "text": "", "photoIds": ["p1"], "goal": null }
  ],
  "photos": { "p1": "data:image/webp;base64,..." }
}
```

## Not built yet

- The trackers for finance, nutrition, sport, education and family. Their pages offer goals to start from.
- Sharing by QR code. A web page can't receive data over Bluetooth, so this comes with the phone app.
- A phone layout, and the Python server.
