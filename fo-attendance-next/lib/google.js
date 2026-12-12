import { google } from 'googleapis';

// One OAuth client using YOUR Google account (refresh token) for both Sheets and Drive.
function getAuth() {
  const auth = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  return auth;
}

export function getSheets() {
  return google.sheets({ version: 'v4', auth: getAuth() });
}

export function getDrive() {
  return google.drive({ version: 'v3', auth: getAuth() });
}

export const SHEET_ID = () => process.env.SHEET_ID;

const HEADER = ['Timestamp', 'Date', 'FO', 'Type', 'Status', 'Distance (m)', 'GPS accuracy (m)', 'Lat', 'Lng', 'Selfie'];

// Creates the "Attendance" tab with a header row if it doesn't exist yet.
export async function ensureAttendanceSheet(sheets) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId: SHEET_ID(),
    fields: 'sheets.properties.title',
  });
  const exists = meta.data.sheets.some((s) => s.properties.title === 'Attendance');
  if (exists) return;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SHEET_ID(),
    requestBody: {
      requests: [{
        addSheet: { properties: { title: 'Attendance', gridProperties: { frozenRowCount: 1 } } },
      }],
    },
  });
  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID(),
    range: 'Attendance!A1',
    valueInputOption: 'RAW',
    requestBody: { values: [HEADER] },
  });
}

// Finds (or creates) the Drive folder that holds selfies.
export async function getPhotoFolderId(drive) {
  const name = process.env.PHOTO_FOLDER_NAME || 'FO Attendance Selfies';
  const list = await drive.files.list({
    q: `name = '${name.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: 'files(id)',
    pageSize: 1,
  });
  if (list.data.files.length) return list.data.files[0].id;

  const created = await drive.files.create({
    requestBody: { name, mimeType: 'application/vnd.google-apps.folder' },
    fields: 'id',
  });
  return created.data.id;
}
