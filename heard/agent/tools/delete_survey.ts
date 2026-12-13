import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { withSurvey } from "../lib/chat.ts";
export default defineTool({
  description:
    "Remove this session's local survey data and revoke all reader access after confirmation.",
  inputSchema: z.object({}).strict(),
  approval: {
    request: always(),
    prompt: () =>
      "Permanently delete this survey from Heard and revoke the local copy? Source files and Eve history remain.",
  },
  execute: (_, ctx) => withSurvey(ctx.session.id, (s) => s.erase()),
});
