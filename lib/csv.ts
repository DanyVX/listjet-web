/**
 * Minimal RFC4180 CSV parse/stringify — just enough to let the UI rewrite
 * a single column (e.g. Title, after a manual edit) in a CSV string the
 * backend already generated, without re-requesting it. Titles/descriptions
 * routinely contain commas, quotes and embedded newlines, so a naive
 * string-replace on the raw text would corrupt the file.
 */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  while (i < n) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === ",") {
      row.push(field);
      field = "";
      i += 1;
      continue;
    }
    if (c === "\r") {
      i += 1;
      continue;
    }
    if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  // Trailing field/row (files without a final newline).
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

function toCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function stringifyCsv(rows: string[][]): string {
  return rows.map((r) => r.map(toCsvField).join(",")).join("\r\n") + "\r\n";
}

/**
 * Replace the values in `targetColumn` for whichever rows match an edited
 * SKU, keyed off `skuColumn`. Rows/columns not present in `edits` are left
 * untouched. Returns the original text unchanged if either column header
 * isn't found, so a header mismatch fails safe instead of corrupting the file.
 */
export function applyColumnEdits(
  csvText: string,
  skuColumn: string,
  targetColumn: string,
  edits: Record<string, string>
): string {
  if (Object.keys(edits).length === 0) return csvText;
  const rows = parseCsv(csvText);
  if (rows.length === 0) return csvText;

  const header = rows[0];
  const skuIdx = header.indexOf(skuColumn);
  const targetIdx = header.indexOf(targetColumn);
  if (skuIdx === -1 || targetIdx === -1) return csvText;

  for (let r = 1; r < rows.length; r++) {
    const sku = rows[r][skuIdx];
    if (sku && Object.hasOwn(edits, sku)) {
      rows[r][targetIdx] = edits[sku];
    }
  }
  return stringifyCsv(rows);
}
