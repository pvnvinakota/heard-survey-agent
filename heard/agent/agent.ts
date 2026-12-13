import { defineAgent } from "eve";
import { controller } from "./lib/router.ts";

export default defineAgent({
  model: controller,
  modelContextWindowTokens: 8_000_000,
  defaultTools: false,
});
