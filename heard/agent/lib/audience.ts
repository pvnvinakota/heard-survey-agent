// Conservative routing for mixed requests. The immutable viewer binding in
// withSurvey is the actual access check, regardless of the words used here.
export const publicRequest = (command: string) =>
  /\b(leadership|leaders?|board|public|executives?|town[ -]?hall|publish|share|view|final|summary|slides?|ceo)\b/i.test(
    command,
  );
