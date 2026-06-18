# Lead Conversion Scoreboard Landing Page

Open `index.html` in a browser to use the page.

## Connect It To Google Sheets

1. Create a Google Sheet.
2. In the sheet, go to `Extensions` > `Apps Script`.
3. Paste the contents of `google-apps-script/Code.gs` into the Apps Script editor.
4. Save the script.
5. Click `Deploy` > `New deployment`.
6. Choose `Web app`.
7. Set `Execute as` to `Me`.
8. Set `Who has access` to `Anyone`.
9. Deploy and copy the Web App URL.
10. In `script.js`, replace `PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE` with that URL.

The page always keeps a local CSV backup in the browser. Use `Download CSV Backup` if you need to recover submissions made before the Google Sheet URL is connected.

The side scoreboard ranks names by total closed deals. Before the Google Sheet URL is connected, it shows submissions saved in the current browser. After the URL is connected, the refresh button pulls shared results from the Sheet.
