/**
 * Drum Practice – lets the iPad app add and remove tasks in this Google Sheet.
 *
 * Setup (once):
 *  1. In the sheet: Extensions → Apps Script. Replace everything in Code.gs with this file. Save.
 *  2. Project Settings (⚙️) → Script properties → Add property: name PIN, value e.g. 4821. Save.
 *  3. Deploy → New deployment → type "Web app".
 *     Execute as: Me.  Who has access: Anyone.  Deploy, approve access, and copy the Web app URL.
 *  4. Put that URL in editUrl in the app's config.js.
 *
 * Nobody can change the sheet without the PIN; after 10 wrong PINs, editing is locked for 15 minutes.
 * After changing this code, use Deploy → Manage deployments → Edit → Version: New version, so the URL stays the same.
 */

const SHEET_NAME = ""; // Leave empty to use the first tab (the one the app reads).
const MAX_FAILS = 10;
const LOCKOUT_SECONDS = 15 * 60;

function doGet() {
  return json_({ ok: true, app: "drum-practice" });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: "Bad request" });
  }
  const lock = LockService.getScriptLock();
  try {
    checkPin_(req.pin);
    lock.waitLock(10000);
    const sheet = sheet_();
    if (req.action === "add") addTask_(sheet, req);
    else if (req.action === "remove") removeTask_(sheet, req);
    else if (req.action !== "ping") throw new Error("Unknown action");
    SpreadsheetApp.flush();
    return json_({ ok: true, rows: sheet.getDataRange().getDisplayValues() });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

function checkPin_(pin) {
  const expected = PropertiesService.getScriptProperties().getProperty("PIN");
  if (!expected) throw new Error("No PIN set up yet – add a PIN script property");
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get("pinFails") || 0);
  if (fails >= MAX_FAILS) throw new Error("Too many wrong PINs – try again in 15 minutes");
  if (String(pin || "").trim() !== String(expected).trim()) {
    cache.put("pinFails", String(fails + 1), LOCKOUT_SECONDS);
    throw new Error("Wrong PIN");
  }
  cache.remove("pinFails");
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
  if (!sheet) throw new Error("Can't find the tasks sheet");
  return sheet;
}

// Same loose column matching as the app: "Task", "To-do Header", "Title"… all work.
function columns_(head) {
  const h = head.map((x) => String(x).trim().toLowerCase());
  const find = (words, avoid) =>
    h.findIndex((x) => words.some((w) => x.includes(w)) && !(avoid || []).some((w) => x.includes(w)));
  const col = {
    person: find(["person", "name", "who"]),
    notes: find(["description", "notes", "note", "detail", "info"]),
    emoji: find(["emoji", "icon"]),
    task: find(["task", "header", "title", "to-do", "todo", "item", "practi"], ["description", "note", "detail"]),
  };
  if (col.person < 0 || col.task < 0) throw new Error('The sheet needs "Person" and "Task" columns');
  return col;
}

const norm_ = (s) => String(s || "").trim().toLowerCase();

function clean_(value, max) {
  let s = String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // store as plain text, never as a formula
  return s;
}

function addTask_(sheet, req) {
  const person = clean_(req.person, 40);
  const task = clean_(req.task, 120);
  const notes = clean_(req.notes, 200);
  const emoji = clean_(req.emoji, 16);
  if (!person || !task) throw new Error("A task needs a name");

  const values = sheet.getDataRange().getDisplayValues();
  const col = columns_(values[0]);
  let width = values[0].length;
  if (emoji && col.emoji < 0) {
    col.emoji = width++;
    sheet.getRange(1, col.emoji + 1).setValue("Emoji");
  }
  if (notes && col.notes < 0) {
    col.notes = width++;
    sheet.getRange(1, col.notes + 1).setValue("Notes");
  }

  const row = new Array(width).fill("");
  row[col.person] = person;
  row[col.task] = task;
  if (col.notes >= 0) row[col.notes] = notes;
  if (col.emoji >= 0) row[col.emoji] = emoji;

  // Insert after this person's last task so the sheet stays grouped by person.
  let after = values.length;
  for (let i = values.length - 1; i >= 1; i--) {
    if (norm_(values[i][col.person]) === norm_(person)) { after = i + 1; break; }
  }
  sheet.insertRowAfter(after);
  sheet.getRange(after + 1, 1, 1, width).setValues([row]);
}

function removeTask_(sheet, req) {
  const values = sheet.getDataRange().getDisplayValues();
  const col = columns_(values[0]);
  const occurrence = Math.max(1, Number(req.occurrence) || 1); // for two tasks with the same name
  let seen = 0;
  for (let i = 1; i < values.length; i++) {
    if (norm_(values[i][col.person]) === norm_(req.person) && norm_(values[i][col.task]) === norm_(req.task)) {
      if (++seen === occurrence) {
        try {
          sheet.deleteRow(i + 1);
        } catch (err) {
          // A sheet can't delete its last remaining row, so clear it instead.
          sheet.getRange(i + 1, 1, 1, values[0].length).clearContent();
        }
        return;
      }
    }
  }
  throw new Error("That task isn't in the sheet any more – tap Refresh");
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
