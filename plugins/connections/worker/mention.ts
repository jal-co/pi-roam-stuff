// What the agent reads for an account named with `@`: how to reach that very account, or what is wrong with it. It is
// asked of what this session's agents hold, so a mention shows them no account they couldn't use anyway.
import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { type Expanded, mentionExpander } from "@earendil-works/pi-roam/v1/worker/mentions";
import { AccountMention, type Named } from "../mention.ts";
import { reachOf, type Source } from "./tools.ts";

/** How long an account may take that is only just being opened. */
const OPENS_MS = 4_000;
const NOT_HERE =
	"this account doesn't work in this chat: a person's own accounts need a chat only they can open, and the others belong to other places. Say so in one sentence, and use no other account instead unless the person says so";

/** `undefined`: not an account of this chat. */
export function told({ account }: Named, sources: readonly Source[]): string | undefined {
	const one = sources.flatMap(({ connections }) => connections).find((each) => each.account === account);
	if (!one) return undefined;
	if (one.status === "again" || one.status === "off")
		return "The person means this account, but its sign-in ended. Say so, and that they can sign in again under Connections. Use no other account instead unless they say so.";
	if (one.status !== "connected") return "The person means this account, but it can't be reached right now. Say so.";
	const reach = reachOf(sources, one.account);
	if (!reach) return "The person means this account, but its rules leave agents no tool. Say so.";
	return `The person means this account for this message: use ${reach.tools}__* with account ${JSON.stringify(reach.label)}, and no other account of ${reach.title} instead. This changes no rule: Pi may still ask before a call.`;
}

export function accountExpander(self: FacetSelf, sources: () => readonly Source[], shut: () => boolean): void {
	mentionExpander(self, AccountMention, {
		ids: ({ service }) => [["service", service]],
		available: (named) => ({ kind: told(named, sources()) === undefined ? "unavailable" : "readable" }),
		expand: async (named, _at, _budget, ctx): Promise<Expanded> => {
			const opens = () =>
				sources().some(({ connections }) =>
					connections.some((one) => one.account === named.account && one.status === "connecting"),
				);
			for (const end = Date.now() + OPENS_MS; opens() && Date.now() < end && !ctx.abortSignal?.aborted; )
				await new Promise((again) => setTimeout(again, 50));
			const text = told(named, sources());
			if (text === undefined)
				return {
					kind: "unavailable",
					reason: shut()
						? `${NOT_HERE}. mcp__pi_connections__private_chat shows them a button to make it private`
						: NOT_HERE,
				};
			return { kind: "expanded", attributes: [], content: [{ type: "text", text }] };
		},
	});
}
