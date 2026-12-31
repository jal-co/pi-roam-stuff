// The services an agent may ask a person to connect, by name. A fixed list: an agent can't name an address, so no mail
// or page can have it ask for a sign-in at a server of its own.
import { FEATURED } from "./added.ts";
import type { Connection } from "./contract.ts";
import { SERVICE_IDS, SERVICES, type ServiceId } from "./services.ts";

export interface Connectable {
	readonly name: string;
	/** What the page of the connections knows it by, where it is connected. */
	readonly key: string;
	/** One of these says what it is: built in, or the server or pack of an added one. */
	readonly service?: ServiceId;
	readonly url?: string;
	readonly pack?: string;
}
export const CONNECTABLE: readonly Connectable[] = [
	...SERVICE_IDS.map((service) => ({ name: SERVICES[service].title, key: service, service })),
	...FEATURED.map(({ name, url }) => ({ name, key: name, url })),
	{ name: "Cloudflare", key: "cloudflare", url: "https://mcp.cloudflare.com/mcp" },
	{ name: "Executor", key: "executor", url: "https://mcp.executor.sh/mcp?elicitation_mode=native" },
	{ name: "GitHub", key: "github", url: "https://api.githubcopilot.com/mcp/" },
	{ name: "Figma", key: "figma", pack: "figma" },
	{ name: "X", key: "x", url: "https://api.x.com/mcp?read_only=true", pack: "x" },
	{ name: "LinkedIn", key: "linkedin", pack: "linkedin" },
];
export const connectable = (name: string): Connectable | undefined => CONNECTABLE.find((one) => one.name === name);

/** Whether `one` is an account of that service. */
export const isOf = ({ pack, service, url }: Connectable, one: Pick<Connection, "service" | "added">): boolean =>
	service !== undefined
		? one.service === service
		: one.added !== undefined &&
			((url !== undefined && one.added.url === url) || (pack !== undefined && one.added.pack === pack));

/** Whether only a new sign-in brings the account back. */
export const isSignedOut = ({ added, status }: Pick<Connection, "added" | "status">): boolean =>
	status === "again" || (status === "off" && added?.signIn !== "none");
