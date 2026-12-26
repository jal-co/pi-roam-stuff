// Whether a command an agent wrote reads values with `op`. It stops the habit, not somebody set on it: the sign-in may
// still be in the session's environment.
const READS = /(?:^|[\s;&|(`"'/])op(?:\s+--?[\w-]+(?:[= ][^\s-][^\s]*)?)*\s+(?:read|run|inject|item\s+get|document\s+get)(?=$|[\s;&|)`"'])/;

export const readsWithOp = (command: string): boolean => READS.test(command);
