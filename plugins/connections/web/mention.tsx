// Connected accounts in the message box's `@` list, in a group of their own: each with its logo, its account and whose it
// is. Only what works in this chat is listed.
import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { useHeld, useMessages, useThings } from "@earendil-works/pi-roam/v1/web";
import {
	type ChipProps,
	mentionType,
	type SourceItem,
	type SourceProps,
} from "@earendil-works/pi-roam/v1/web/mentions";
import { useEffect, useEffectEvent } from "react";
import { type Connection, type ConnectionsId, ConnectionsKind, Mine, OwnChat } from "../contract.ts";
import { AccountMention, type Named } from "../mention.ts";
import { messages } from "../messages.ts";
import { Badge } from "../primitives.web.ts";
import { CableIcon } from "./cable-icon.tsx";
import { iconOf } from "./commands.tsx";
import { useServiceWords } from "./parts.tsx";

/** The lowest score that counts: letters merely in order are no match. */
const MATCH = 50;
const ROWS = 20;

export function Source({ base, purpose, query, report, where }: SourceProps<Named>) {
	const { t } = useMessages(messages);
	const words = useServiceWords();
	const chat = useHeld(OwnChat, where.session ? { session: where.session } : undefined, ["own"]);
	// The nearest list of the place's shared accounts applies alone, as for the agents.
	const lists = useThings(where.workspace, { kind: ConnectionsKind });
	const rows = lists.kind === "ready" ? lists.rows : [];
	const nearest = rows.findLast(({ hidden }) => !hidden)?.thing as ConnectionsId | undefined;
	const place = useHeld(
		ConnectionsKind.contract,
		nearest ? { workspace: where.workspace, thing: nearest } : undefined,
		["connections"],
	);
	/** Before there is a chat, nobody knows who will be in it: the agent is told when it doesn't work. */
	const alone = where.session === undefined || (chat.kind === "ready" && chat.held.data.own);
	const mine = useHeld(Mine, alone ? {} : undefined, ["connections"]);
	const here: readonly Connection[] = [
		...(alone && mine.kind === "ready" ? mine.held.data.connections : []),
		...(place.kind === "ready" ? place.held.data.connections : []),
	];
	const typed = query.trim();
	const items = (): SourceItem<Named>[] => {
		return here.flatMap((one): SourceItem<Named>[] => {
			if (one.status === "unclaimed" || one.status === "off") return [];
			const { title } = words(one.service, one.added);
			const several = here.filter(({ service }) => service === one.service).length > 1;
			const named = one.name !== "" && one.name !== title;
			const label = several && named ? `${title} ${one.name}` : title;
			const score = Math.max(
				rankLabel(typed, title),
				rankLabel(typed, label),
				named ? rankLabel(typed, one.name) : 0,
			);
			if (typed !== "" && score < MATCH) return [];
			return [
				{
					key: one.account,
					subject: { service: title, account: one.account },
					label,
					hint: [
						...(named && !several ? [one.name] : []),
						t(one.owner === "" ? "withTeam" : "onlyYou"),
						...(one.status === "again" ? [t("lapsed")] : []),
					].join(", "),
					icon: iconOf(one.service, one.added?.url),
					score,
				},
			];
		});
	};
	const loading =
		(alone && mine.kind === "loading") ||
		lists.kind === "loading" ||
		(nearest !== undefined && place.kind === "loading") ||
		(where.session !== undefined && chat.kind === "loading");
	const found = {
		query,
		items:
			base && purpose === "insert"
				? items()
						.sort((a, b) => b.score - a.score)
						.slice(0, ROWS)
				: [],
		done: !base || !loading,
	};
	const tell = useEffectEvent(() => report(found));
	/** What it found, as text: each render makes the list anew, and only another one is told. */
	const now = JSON.stringify(found);
	// biome-ignore lint/correctness/useExhaustiveDependencies: see `now`
	useEffect(() => tell(), [now, report]);
	return null;
}

function Chip({ label, outcome, WithTooltip }: ChipProps<Named>) {
	const { t } = useMessages(messages);
	const said = outcome === "unavailable" ? t("accountNotHere") : t("accountChip");
	return (
		<span className="inline-flex max-w-full align-middle" data-ui="connections">
			<WithTooltip
				render={<Badge className="max-w-full" data-chip-kind="mention" data-mention-type={AccountMention.name} />}
				tooltip={`${label}, ${said}`}
			>
				<span className="truncate">{`@${label}`}</span>
			</WithTooltip>
		</span>
	);
}

export function accountMentions(self: FacetSelf): void {
	mentionType(self, AccountMention, {
		title: messages.message("pageTitle"),
		icon: CableIcon,
		source: Source,
		chip: Chip,
		describe: () => messages.message("accountChip"),
	});
}
