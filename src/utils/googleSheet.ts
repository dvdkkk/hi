const SCHEDULE_SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1qGjGea8cKHfza8-TKSY7KCivIjKYZiRngCgSWeMZ2OA/export?format=csv&gid=0';

/**
 * Parses an RFC 4180 compliant CSV string into a 2D array of strings.
 * Properly handles quoted fields containing commas, newlines, and escaped quotes ("").
 */
export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  // Strip UTF-8 BOM if present
  const text = csvText.charCodeAt(0) === 0xfeff ? csvText.slice(1) : csvText;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell);
        currentCell = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Extracts a cell value using 1-based row and 0-based column indices (e.g. D8 -> row 8, col 3).
 */
export function getCsvCell(rows: string[][], rowNumber: number, colIndex: number): string | null {
  const row = rows[rowNumber - 1];
  if (!row || colIndex < 0 || colIndex >= row.length) {
    return null;
  }
  const value = row[colIndex]?.replace(/\r\n/g, '\n').trim();
  return value ? value : null;
}

/**
 * Fetches '시트1' D8 cell value from the configured Google Spreadsheet in real time.
 * Uses a cache-busting timestamp and `no-store` so every page load/refresh gets fresh data.
 */
export async function fetchScheduleFromSheet(signal?: AbortSignal): Promise<string | null> {
  const separator = SCHEDULE_SHEET_CSV_URL.includes('?') ? '&' : '?';
  const url = `${SCHEDULE_SHEET_CSV_URL}${separator}_ts=${Date.now()}`;

  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch spreadsheet (${response.status})`);
  }

  const csvText = await response.text();
  const rows = parseCsv(csvText);

  // '시트1' D8 cell -> Row 8 (index 7), Column D (index 3)
  return getCsvCell(rows, 8, 3);
}
