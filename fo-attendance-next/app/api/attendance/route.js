import { NextResponse } from 'next/server';
import { Readable } from 'stream';
import { getSheets, getDrive, SHEET_ID, ensureAttendanceSheet, getPhotoFolderId } from '../../../lib/google';
import { distanceMeters, formatInTz } from '../../../lib/geo';
import { FO_PIN_BY_NAME } from '../../../lib/fo-names';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 30;

const OFFICE_LAT = parseFloat(process.env.OFFICE_LAT);
const OFFICE_LNG = parseFloat(process.env.OFFICE_LNG);
const MAX_DISTANCE_M = parseFloat(process.env.MAX_DISTANCE_M || '10');
const MAX_ACCURACY_M = parseFloat(process.env.MAX_ACCURACY_M || '30');
const TIMEZONE = process.env.TIMEZONE || 'Asia/Kolkata';

const reply = (ok, msg, status = 200) => NextResponse.json({ ok, msg }, { status });

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return reply(false, 'Bad request.', 400); }

  const { name, pin, lat, lng, accuracy, photo } = body || {};
  if (!name || !pin) return reply(false, 'Select your name and enter PIN.', 400);
  if (![lat, lng, accuracy].every((n) => typeof n === 'number' && Number.isFinite(n))) {
    return reply(false, 'Location missing.', 400);
  }

  try {
    const sheets = getSheets();

    // 1. Verify FO + PIN
    const fosRes = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: 'FOs!A2:B' });
    const fo = (fosRes.data.values || []).find((r) => String(r[0] || '').trim() === name);
    const sheetPin = fo ? String(fo[1] || '').trim() : '';
    const pinMatches = sheetPin
      ? sheetPin === String(pin).trim()
      : FO_PIN_BY_NAME[name] === String(pin).trim();
    if (!pinMatches) return reply(false, 'Wrong PIN.');

    // 2. Verify location + selfie
    const dist = Math.round(distanceMeters(lat, lng, OFFICE_LAT, OFFICE_LNG));
    let reason = '';
    if (accuracy > MAX_ACCURACY_M) {
      reason = `GPS not accurate enough (${Math.round(accuracy)} m). Step near a window/outside and retry.`;
    } else if (dist > MAX_DISTANCE_M) {
      reason = `You are ${dist} m from the office (limit ${MAX_DISTANCE_M} m).`;
    } else if (typeof photo !== 'string' || !photo.startsWith('data:image/jpeg;base64,')) {
      reason = 'Selfie is required.';
    } else if (photo.length > 3_000_000) {
      reason = 'Selfie is too large. Retake it.';
    }

    await ensureAttendanceSheet(sheets);
    const now = new Date();
    const t = formatInTz(now, TIMEZONE);

    if (reason) {
      await sheets.spreadsheets.values.append({
        spreadsheetId: SHEET_ID(),
        range: 'Attendance!A1',
        valueInputOption: 'RAW',
        requestBody: { values: [[t.time, t.date, name, '', 'REJECTED: ' + reason, dist, Math.round(accuracy), lat, lng, '']] },
      });
      return reply(false, reason);
    }

    // 3. Auto IN / OUT from this FO's last successful scan today
    const existing = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: 'Attendance!A2:E' });
    const rows = existing.data.values || [];
    let type = 'IN';
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (r[2] === name && r[4] === 'OK' && r[1] === t.date) {
        type = r[3] === 'IN' ? 'OUT' : 'IN';
        break;
      }
    }

    // 4. Save selfie to Drive
    const drive = getDrive();
    const folderId = await getPhotoFolderId(drive);
    const safeName = name.replace(/[^\w -]/g, '_');
    const fileName = `${t.time.replace(' ', '_').replace(/:/g, '-')}_${safeName}_${type}.jpg`;
    const buffer = Buffer.from(photo.split(',')[1], 'base64');
    const file = await drive.files.create({
      requestBody: { name: fileName, parents: [folderId] },
      media: { mimeType: 'image/jpeg', body: Readable.from(buffer) },
      fields: 'webViewLink',
    });

    await sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID(),
      range: 'Attendance!A1',
      valueInputOption: 'RAW',
      requestBody: { values: [[t.time, t.date, name, type, 'OK', dist, Math.round(accuracy), lat, lng, file.data.webViewLink]] },
    });

    return reply(true, `Checked ${type} at ${t.clock}`);
  } catch (e) {
    console.error(e);
    return reply(false, 'Server error. Please try again.', 500);
  }
}
