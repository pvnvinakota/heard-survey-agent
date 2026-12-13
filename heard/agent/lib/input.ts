import { parse } from "csv-parse/sync";
import {
  openSync,
  closeSync,
  constants,
  fstatSync,
  readFileSync,
  realpathSync,
} from "node:fs";
import { resolve } from "node:path";
import type { Source } from "./interpret.ts";

export const MAX_BYTES = 5_000_000;
const MAX_ROWS = 25000;
export const rowId = (n: number) => "R" + String(n).padStart(4, "0");
export class InputError extends Error {}
function readFixture(name: string) {
  if (!/^[\w-][\w. -]{0,100}\.(?:csv|xlsx)$/i.test(name))
    throw new InputError("Use a simple filename inside fixtures/.");
  const path = resolve("fixtures", name);
  try {
    if (realpathSync(path) !== path) throw new Error();
    const fd = openSync(
      path,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
    try {
      const st = fstatSync(fd);
      if (!st.isFile() || st.size > MAX_BYTES) throw new Error();
      return readFileSync(fd);
    } finally {
      closeSync(fd);
    }
  } catch {
    throw new InputError(
      "Cannot read the file. Check the name inside fixtures/, the 5 MB limit and file permissions. Links are blocked.",
    );
  }
}
export function fileCSV(name: string) {
  const bytes = readFixture(name);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new InputError("Save the CSV as UTF-8 and try again.");
  }
}
export async function loadFile(name: string) {
  return /\.xlsx$/i.test(name) ? workbook(readFixture(name)) : fileCSV(name);
}
export async function workbook(bytes: Uint8Array) {
  if (bytes.length > MAX_BYTES) throw new InputError("Workbook exceeds 5 MB.");
  try {
    const { unzipSync } = await import("fflate");
    let budget = 25_000_000;
    let parts = 0;
    // Check size and dimensions before a spreadsheet reader allocates a rectangular sheet.
    const sheets = unzipSync(bytes, {
      filter: (f) => {
        if (++parts > 500 || (budget -= f.originalSize) < 0) throw Error();
        return /^xl\/worksheets\/[^/]+\.xml$/.test(f.name);
      },
    });
    if (Object.keys(sheets).length !== 1)
      throw new InputError("Export one worksheet so no tabs are overlooked.");
    const xml = new TextDecoder().decode(Object.values(sheets)[0]);
    if (/<(?:\w+:)?f[\s>]/.test(xml))
      throw new InputError(
        "Paste spreadsheet formulas as values before importing.",
      );
    for (const ref of xml.matchAll(/\b(?:r|ref)="(?:\w+:)?([A-Z]+)(\d+)"/g)) {
      if (ref[1].length > 1 || Number(ref[2]) > MAX_ROWS + 1)
        throw new InputError(
          "Use one worksheet of up to 26 columns and 25,000 responses.",
        );
    }
    const { readSheet } = await import("read-excel-file/node");
    const cells = await readSheet(Buffer.from(bytes), { trim: false });
    return cells
      .map((row) =>
        row
          .map((x) => '"' + String(x ?? "").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\n");
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError(
      "Could not read this workbook. Try an unprotected, single-sheet XLSX or export UTF-8 CSV.",
    );
  }
}
const key = (h: string) => {
  const name = h
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  if (
    /^(?:comments?|open (?:ended )?(?:text|feedback|comments?)|feedback|answer|response|suggestions?|survey (?:answer|comment)|verbatim)$/.test(
      name,
    ) ||
    /^(?:q\d+[.:]?\s*)?(?:what|how|is there|any|which|if you).*(?:chang|improv|suggest|feedback|comment)/.test(
      name,
    )
  )
    return "comment";
  if (/^(?:team|department|dept|division|function)$/.test(name))
    return "department";
  if (/^(?:site|location|plant|work location|office)$/.test(name))
    return "site";
  if (/^(?:team size|team headcount)$/.test(name)) return "teamSize";
  return "";
};
function delimiter(text: string) {
  let inQuotes = false;
  const n: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  for (const ch of text.slice(0, 32000)) {
    if (ch === '"') inQuotes = !inQuotes;
    if (!inQuotes && /[\r\n]/.test(ch)) break;
    if (!inQuotes && ch in n) n[ch]++;
  }
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0];
}
export function looksLikeCSV(text: string) {
  const head = text.split(/\r?\n/, 1)[0];
  return (
    text.includes("\n") &&
    head
      .split(delimiter(head))
      .some((col) => key(col.replaceAll('"', "")) === "comment")
  );
}
export function readCSV(csv: string): Source[] {
  if (Buffer.byteLength(csv) > MAX_BYTES || /[\u0000\ufffd]/.test(csv))
    throw new InputError("Use valid UTF-8 CSV up to 5 MB.");
  let records: string[][];
  try {
    records = parse(csv, {
      bom: true,
      delimiter: delimiter(csv),
      relax_column_count: true,
      max_record_size: 32000,
      skip_empty_lines: false,
      to: MAX_ROWS + 2,
    });
  } catch (error) {
    const line = (error as { lines?: number }).lines;
    throw new InputError(
      "Malformed CSV" +
        (line ? " near line " + line : "") +
        ". Check quoting and record length.",
    );
  }
  const header: string[] = records.shift()?.map(key) ?? [];
  const recognized = header.filter(Boolean);
  if (
    !header.includes("comment") ||
    new Set(recognized).size !== recognized.length
  )
    throw new InputError(
      "Use one comment, comments, feedback or survey-question column. Rename ambiguous headers. Optional columns include department, site and team_size.",
    );
  if (!records.length || records.length > MAX_ROWS)
    throw new InputError("Supply 1–25,000 response rows.");
  return records.map((cells, i) => {
    const get = (k: string) => cells[header.indexOf(k)] ?? "";
    if (get("comment").length > 4000)
      throw new InputError(rowId(i + 1) + " exceeds 4,000 characters.");
    const raw = get("teamSize").trim();
    if (raw && !/^[1-9]\d{0,6}$/.test(raw))
      throw new InputError(
        rowId(i + 1) +
          " has an invalid team_size. Use a positive whole number or leave blank.",
      );
    return {
      id: rowId(i + 1),
      comment: get("comment"),
      department: get("department").trim(),
      site: get("site").trim(),
      ...(raw ? { teamSize: Number(raw) } : {}),
      ...(cells.slice(header.length).some((c) => c.trim())
        ? { extra: true }
        : {}),
    };
  });
}
