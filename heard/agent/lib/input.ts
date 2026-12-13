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
export const rowId = (n: number) => "R" + String(n).padStart(4, "0");
export class InputError extends Error {}

export function fileCSV(name: string): string {
  if (!/^[\w-][\w.-]{0,100}\.csv$/i.test(name))
    throw new InputError("Use a simple filename inside fixtures/.");
  const path = resolve("fixtures", name);
  try {
    if (realpathSync(path) !== path) throw new Error();
    const fd = openSync(
      path,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.size > MAX_BYTES) throw new Error();
      return new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(fd));
    } finally {
      closeSync(fd);
    }
  } catch {
    throw new InputError(
      "Cannot read this file. Use a UTF-8 CSV in fixtures/ up to 5 MB, without links.",
    );
  }
}

export function readCSV(csv: string): Source[] {
  if (Buffer.byteLength(csv) > MAX_BYTES || /[\u0000\ufffd]/.test(csv))
    throw new InputError("Use valid UTF-8 CSV up to 5 MB.");
  let records: string[][];
  try {
    records = parse(csv, {
      bom: true,
      relax_column_count_less: true,
      max_record_size: 32000,
      skip_empty_lines: false,
      to: 10002,
    });
  } catch (error) {
    const line = (error as { lines?: number }).lines;
    throw new InputError(
      "Malformed CSV" +
        (line ? " near line " + line : "") +
        ". Check quotes and extra columns.",
    );
  }
  const header = records.shift()?.map((h) => h.trim().toLowerCase()) ?? [];
  if (
    !header.includes("comment") ||
    new Set(header).size !== header.length ||
    header.includes("")
  )
    throw new InputError(
      "Require a comment header and unique nonempty column names. Optional department and site.",
    );
  if (!records.length || records.length > 10000)
    throw new InputError("Supply 1–10,000 response rows.");
  return records.map((cells, i) => {
    const get = (key: string) => cells[header.indexOf(key)] ?? "";
    if (get("comment").length > 4000)
      throw new InputError(rowId(i + 1) + " exceeds 4,000 characters.");
    return {
      id: rowId(i + 1),
      comment: get("comment"),
      department: get("department"),
      site: get("site"),
    };
  });
}
