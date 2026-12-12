import { NextResponse } from 'next/server';
import { getSheets, SHEET_ID } from '../../../lib/google';
import { FO_NAMES } from '../../../lib/fo-names';

export const dynamic = 'force-dynamic';

// Returns only FO names (never PINs) for the dropdown.
export async function GET() {
  try {
    const sheets = getSheets();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID(),
      range: 'FOs!A2:A',
    });
    const sheetNames = (res.data.values || []).map((r) => String(r[0] || '').trim()).filter(Boolean);
    const names = [...new Set([...FO_NAMES, ...sheetNames])];
    return NextResponse.json({ names });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ names: FO_NAMES });
  }
}
