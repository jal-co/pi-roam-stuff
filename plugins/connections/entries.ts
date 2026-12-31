import type { View } from "./pack.ts";
import type { ServiceId } from "./services.ts";
import { connectionsPlugin } from "./stored.ts";

/** Tells the person in the conversation that Google held something back. */
export const WithheldNote = connectionsPlugin.entry<{
	readonly service: ServiceId;
	readonly count: number;
	readonly reasons: string[];
}>("withheld");

/** Tells them that nobody knows whether a mail went out. */
export const UnclearNote = connectionsPlugin.entry<{ readonly service: ServiceId }>("unclear");

/** Says that personal accounts need a private chat, with Pi's own Share a press away. Names nobody. */
export const PrivateNote = connectionsPlugin.entry<Record<string, never>>("private");

/** Shows services by the names an agent gave, `[]` for all that is connected. What is connected isn't kept in it. */
export const ConnectionsNote = connectionsPlugin.entry<{ readonly services: string[] }>("connections");

/** Says that a connector an agent wrote was added, with the way to connect it. */
export const ConnectorNote = connectionsPlugin.entry<{ readonly title: string; readonly change: boolean }>("connector");

/** Shows what a service gave back, as its pack draws it. The agent has the whole answer. */
export const ResultNote = connectionsPlugin.entry<View>("result");
