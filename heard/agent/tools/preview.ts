import { defineTool } from "eve/tools";
import { z } from "zod";
import { prepare } from "../lib/release.ts";
import { keys } from "../lib/report.ts";
import { withSurvey } from "../lib/chat.ts";

export default defineTool({
  description: "Preview safe topic aggregates after the HR review.",
  inputSchema: z
    .object({
      topics: z.string().max(300),
      group: z
        .object({
          axis: z.enum(["site", "department"]).optional(),
          name: z.string().min(1).max(80),
        })
        .optional(),
    })
    .strict(),
  execute: ({ topics, group }, ctx) =>
    withSurvey(ctx.session.id, (s) =>
      prepare(s, topics ? keys(topics) : undefined, group),
    ),
});
