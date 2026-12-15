# Drum Practice (practice tasks widget)

A Home Screen web app for iPad that shows each week's drum practice tasks for Dylan and Alice.

- A tab for each person (🦖 Dylan, 🦄 Alice), with their own task list
- Tap a task to tick it off. Ticks clear automatically at midnight, so each task can be done once a day
- A progress ring, a "🔥 days in a row" streak, cheers and confetti when everything's done
- Tasks come from a Google Sheet you can edit on your phone, with no code changes or commits
- Grown-ups can add and remove tasks from the iPad too (PIN-protected), and the changes go straight into the sheet. Turned on.
- Works offline: the last tasks loaded and today's ticks are saved on the iPad

**Status:** live at https://dylancolinowen.github.io/drums-ipad-apps/projects/practice-tasks-widget/

## Files

| File | What it is |
| --- | --- |
| `config.js` | **The file you edit**: Google Sheet link, edit link, people, emojis and colours |
| `apps-script/Code.gs` | Script to paste into the Google Sheet so the app can add and remove tasks |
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

## 2. Turn on editing from the iPad (optional)

This lets a grown-up add and remove tasks in the app, protected by a PIN. Do these steps on a computer:

1. Open the Google Sheet → **Extensions → Apps Script**.
2. Delete what's in `Code.gs`, paste in all of [`apps-script/Code.gs`](apps-script/Code.gs), and click **Save** 💾.
3. Click **Project Settings** ⚙️ → **Script properties** → **Add script property**. Property: `PIN`, value: a PIN of your choice (e.g. 4 digits). Save.
4. Click **Deploy → New deployment** → ⚙️ **Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Click **Deploy**, then **Authorize access** and allow it. Google may warn that the app isn't verified: click **Advanced → Go to … (unsafe)**. It's your own script, so this is expected.
5. Copy the **Web app URL** (it ends in `/exec`) and put it in `editUrl` in `config.js` (or send it to Claude).

In the app, tap **Edit** above the list and enter the PIN once; the iPad remembers it. Tap ⊖ then **Remove** to delete a task, or **+ Add a task** to add one for the person whose tab is open. Tap **Done** when finished.

How it stays safe:
- The PIN is stored in the script's settings, never in this public repo. The edit link alone can't change anything.
- After 10 wrong PINs, editing is locked for 15 minutes.
- To change the PIN, edit the `PIN` script property. The iPad will ask for the new one.
- If you change `Code.gs` later, use **Deploy → Manage deployments → ✏️ Edit → Version: New version** so the link stays the same.

## 3. Hosting

Hosted on GitHub Pages from the `main` branch of this repo. Every push to `main` redeploys within a minute or two:
https://dylancolinowen.github.io/drums-ipad-apps/projects/practice-tasks-widget/

## 4. Add it to the iPad

Open the address above in **Safari** → Share button → **Add to Home Screen**. It opens full screen with the drum icon, like a normal app.

## Run locally

```bash
python3 -m http.server 5173 --directory projects/practice-tasks-widget
```

Then open http://localhost:5173.

## Possible next steps

- A native iOS Home Screen widget (needs Xcode and an Apple developer account), reading the same sheet
- Syncing ticks between devices (right now ticks are saved on one iPad)
