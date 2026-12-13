import { interpret, type Source, type Response } from "./interpret.ts";
import { smallGroup } from "./signals.ts";

export type Analyzer = (rows: Source[]) => Promise<Response[]>;
export const local: Analyzer = async (rows) =>
  rows.map((row) => {
    const reading = interpret(row.comment);
    if (row.extra) reading.flags.push("columns");
    // Employee counts come from explicit metadata, never response counts.
    if (
      !["blank", "placeholder"].includes(reading.category) &&
      ((row.teamSize !== undefined && row.teamSize < 10) ||
        smallGroup.test(row.department + " " + row.site))
    ) {
      if (!reading.flags.includes("identity")) reading.flags.push("identity");
    }
    return { ...row, ...reading };
  });
