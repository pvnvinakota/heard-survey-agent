import { defineTool } from "eve/tools";
import { z } from "zod";
import { publicCopy } from "../lib/release.ts";
import { withSurvey } from "../lib/chat.ts";

export default defineTool({
  description:
    "Read only approved, general town-hall wording. No raw records or custom filters.",
  inputSchema: z
    .object({
      receipt: z
        .string()
        .regex(/^[0-9a-f]{32}$/)
        .optional(),
    })
    .strict(),
  execute: ({ receipt }, ctx) =>
    withSurvey(ctx.session.id, (s) => publicCopy(s, receipt), true),
});
