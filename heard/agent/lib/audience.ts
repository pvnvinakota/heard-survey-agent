// Intent routing is separate from the durable per-session reader boundary.
export const isLoad =
  /^(?:load|import|analy[sz]e|read) (?:fixtures\/)?([\w. -]+\.(?:csv|xlsx))$/i;
export const publicRequest = (command: string) =>
  !isLoad.test(command.trim()) &&
  /\b(leadership|leaders?|board|public|executives?|town[ -]?hall|publish|share|view|final|slides?|ceo)\b/i.test(
    command,
  );
