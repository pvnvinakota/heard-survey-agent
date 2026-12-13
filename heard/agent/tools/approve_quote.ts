import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { withSurvey } from "../lib/chat.ts";
import { permitQuote } from "../lib/privacy.ts";
export default defineTool({
  description:
    "Require an individual HR decision on a screened phrase before any draft can include it.",
  inputSchema: z.object({ id: z.string().regex(/^R\d{4,5}$/) }).strict(),
  approval: {
    request: always(),
    prompt: ({ input }) =>
      "Approve the exact phrase shown by quotes for " +
      input.id +
      "? Confirm it cannot identify anyone in context. This does not release a draft.",
  },
  execute: ({ id }, ctx) =>
    withSurvey(ctx.session.id, (s) => permitQuote(s, id)),
});
