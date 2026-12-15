// Practice Tasks settings. Edit this file to change who appears and where tasks come from.
window.PRACTICE_CONFIG = {
  // Your Google Sheet link. Either works:
  //  - the normal share link (Share → "Anyone with the link" → Viewer), or
  //  - a "Publish to web" CSV link (File → Share → Publish to web → CSV).
  // Leave empty to use the sample tasks in tasks.sample.csv.
  sheetUrl: "https://docs.google.com/spreadsheets/d/1yJisph8uQYafcdsyyCOOcemkLWNExS8U9mqXzncCN8Y/edit?usp=sharing",

  // Web app URL of the Apps Script in apps-script/Code.gs (ends in /exec). Turns on the Edit button,
  // so a grown-up with the PIN can add and remove tasks from the iPad. Leave empty to turn editing off.
  editUrl: "https://script.google.com/macros/s/AKfycbz-NK2HPsn-P-1Y85FL8R6mAHfdGX_SCjXA9mhxtsGDCBAwg2vvaYnsaht_rviehR_oMA/exec",

  // Used when sheetUrl is empty, or on the very first launch if the sheet can't be reached.
  fallbackCsv: "tasks.sample.csv",

  // People shown as tabs, in this order. Names must match the "Person" column in the sheet
  // (capital letters don't matter). Anyone else in the sheet gets a tab too, with a default look.
  people: {
    Dylan: { emoji: "🦖", color: "#FF9500" },
    Alice: { emoji: "🦄", color: "#AF52DE" },
  },
};
