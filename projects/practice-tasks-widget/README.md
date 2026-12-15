# Drum Practice (practice tasks widget)

A Home Screen web app for iPad that shows each week's drum practice tasks for Dylan and Alice.

- A tab for each person (🦖 Dylan, 🦄 Alice), with their own task list
- Tap a task to tick it off. Ticks clear automatically at midnight, so each task can be done once a day
- A progress ring, a "🔥 days in a row" streak, cheers and confetti when everything's done
- Tasks come from a Google Sheet you can edit on your phone, with no code changes or commits
- Works offline: the last tasks loaded and today's ticks are saved on the iPad

**Status:** built, linked to the Google Sheet and tested locally. Not hosted yet.

## Files

| File | What it is |
| --- | --- |
| `config.js` | **The file you edit**: Google Sheet link, people, emojis and colours |
| `tasks.sample.csv` | Example tasks used until a sheet is linked |
| `index.html`, `style.css`, `app.js` | The app |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and Home Screen icon |

## 1. Set up the Google Sheet

1. Create a Google Sheet with these columns in row 1 (only **Person** and **Task** are required):

   | Person | Task | Emoji | Notes |
   | --- | --- | --- | --- |
   | Dylan | Paradiddles | 🥁 | 5 mins at 90 bpm |
   | Alice | Basic rock beat | 🥁 | Slow and steady at 70 bpm |

   Headings are matched loosely: "To-do Header" or "Title" work for Task, and "To-do Description" works for Notes. Tasks without an emoji get a rotating music emoji.

2. Share it: **Share → General access → Anyone with the link → Viewer**, then copy the link.
   (Or on a computer: **File → Share → Publish to web → CSV** and copy that link instead.)
3. Paste the link into `sheetUrl` in `config.js`.

Each week, just edit the rows in the Google Sheets app on your phone. The iPad picks up the changes the next time the app is opened or **↻ Refresh** is tapped. Published-to-web links can take up to ~5 minutes to update.

Ticks belong to the task text, so editing or adding a row doesn't clear the other ticks, but renaming a task resets that task's tick.

## 2. Host it

The iPad needs an `https://` address. Any static host works. The simplest is **GitHub Pages**: push this repo to GitHub, then go to **Settings → Pages** and deploy from the `main` branch. The app will be at
`https://<user>.github.io/<repo>/projects/practice-tasks-widget/`.

## 3. Add it to the iPad

Open the address in **Safari** → Share button → **Add to Home Screen**. It opens full screen with the drum icon, like a normal app.

## Run locally

```bash
python3 -m http.server 5173 --directory projects/practice-tasks-widget
```

Then open http://localhost:5173.

## Possible next steps

- A native iOS Home Screen widget (needs Xcode and an Apple developer account), reading the same sheet
- Syncing ticks between devices (right now ticks are saved on one iPad)
