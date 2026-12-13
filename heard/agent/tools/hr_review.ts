import { defineTool } from "eve/tools";
import { z } from "zod";
import { privateChat, withSurvey } from "../lib/chat.ts";
import { InputError, workbook, MAX_BYTES } from "../lib/input.ts";

export default defineTool({
  description:
    "Run one exact private HR command or ingest CSV data in the current HR session.",
  inputSchema: z
    .object({
      command: z.string().max(800),
      guide: z.string().max(2000).optional(),
      csv: z.string().max(5000000).optional(),
      attachment: z
        .string()
        .regex(
          /^\/workspace\/\.eve\/attachments\/[a-f0-9]+\/[^\/\\\r\n]+\.(?:csv|xlsx)$/i,
        )
        .optional(),
    })
    .strict(),
  execute: ({ command, csv, attachment, guide }, ctx) =>
    withSurvey(ctx.session.id, async (s) => {
      if (command === "help" && guide) return guide;
      if (attachment) {
        const files = await ctx.getSandbox();
        if (/\.xlsx$/i.test(attachment)) {
          const stream = await files.readFile({
            path: attachment,
            signal: ctx.abortSignal,
          });
          if (!stream)
            throw new InputError("Missing workbook. Use load filename.xlsx.");
          const reader = stream.getReader();
          const parts: Uint8Array[] = [];
          let size = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if ((size += value.length) > MAX_BYTES) {
              await reader.cancel();
              throw new InputError("Workbook exceeds 5 MB.");
            }
            parts.push(value);
          }
          return privateChat(s, "import", await workbook(Buffer.concat(parts)));
        }
        const text = await files.readTextFile({
          path: attachment,
          signal: ctx.abortSignal,
        });
        if (text === null)
          throw new InputError(
            "Missing attachment. Reattach a CSV or use load filename.csv.",
          );
        return privateChat(s, "import", text);
      }
      return privateChat(s, command, csv);
    }),
});
