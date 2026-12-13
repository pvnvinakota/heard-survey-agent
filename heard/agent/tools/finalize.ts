import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { release } from "../lib/release.ts";
import { withSurvey } from "../lib/chat.ts";

export default defineTool({
  description:
    "After explicit human approval, recheck the exact version and create a local shareable copy.",
  inputSchema: z
    .object({ version: z.string().regex(/^[a-f0-9]{16}$/) })
    .strict(),
  approval: {
    request: always(),
    prompt: ({ input }) =>
      "Approve the exact town-hall preview " +
      input.version +
      " for local use? Nothing will be sent.",
  },
  execute: ({ version }, ctx) =>
    withSurvey(ctx.session.id, (s) => release(s, version)),
});
