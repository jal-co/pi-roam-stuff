// Cmd+K: the connections pages as commands, and what is connected as places to go to.
import { arr, type FacetSelf, obj, type Static, str, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { defineMentionType, rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import {
	AddIcon,
	type Command,
	command,
	GroupIcon,
	pageHold,
	useCommand,
	useHeld,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { CommandGroup, CommandItem, useCommandMenuQuery } from "@earendil-works/pi-roam/v1/web/commands";
import { mentionType, type SourceItem, type SourceProps } from "@earendil-works/pi-roam/v1/web/mentions";
import { type ComponentType, useEffect, useEffectEvent } from "react";
import { hostOf } from "../added.ts";
import { type Connection, type ConnectionsId, Mine, type PersonalId } from "../contract.ts";
import { messages } from "../messages.ts";
import type { ServiceId } from "../services.ts";
import { connectionsPlugin } from "../stored.ts";
import { byService, namesOf } from "./accounts.ts";
import { CableIcon } from "./cable-icon.tsx";
import { Logo } from "./logos.tsx";
import { useServiceWords } from "./parts.tsx";
import { usePlaces } from "./places.ts";
import { type Page, shape, useConnectionsPage } from "./route.ts";

const TERMS = [messages.message("commandTerms")];
const OpenOwn: Command = {
	id: connectionsPlugin.id("own"),
	title: messages.message("pageTitle"),
	searchTerms: TERMS,
	priority: 1,
	icon: CableIcon,
};
const OpenShared: Command = {
	id: connectionsPlugin.id("shared"),
	title: messages.message("sharedPlaces"),
	icon: GroupIcon,
};
const OpenOne: Command = {
	id: connectionsPlugin.id("open"),
	title: messages.message("openTitle"),
	icon: CableIcon,
};
const Add: Command = {
	id: connectionsPlugin.id("add"),
	title: messages.message("addConnection"),
	searchTerms: [messages.message("addTitle")],
	icon: AddIcon,
};

function Commands() {
	const page = useConnectionsPage();
	useCommand(OpenOwn, page && (() => page.open()));
	useCommand(OpenShared, () => ({ page: <SharedPlaces /> }));
	useCommand(OpenOne, () => ({ page: <Connected /> }));
	useCommand(Add, page && (() => page.open({ kind: "add" })));
	return null;
}

/** The accounts of one service in one place, or the person's own. */
interface Entry {
	readonly key: string;
	readonly service: ServiceId;
	readonly title: string;
	readonly names: readonly string[];
	readonly icon: ComponentType;
	/** `undefined`: the person's own. */
	readonly shared:
		| { readonly workspace: WorkspaceId; readonly thing: ConnectionsId; readonly place: string }
		| undefined;
}

/** A row's icon is a component: one for each logo, so that it stays the same. */
const icons = new Map<string, ComponentType>();
export function iconOf(service: ServiceId, url = ""): ComponentType {
	const key = `${service} ${url}`;
	const known = icons.get(key);
	if (known) return known;
	const Icon = () => <Logo host={hostOf(url)} otherwise={<CableIcon />} service={service} />;
	icons.set(key, Icon);
	return Icon;
}

/** What is connected, the person's own first. `Mine` holds nobody else's, whatever they administer. */
function useEntries() {
	const words = useServiceWords();
	const mine = useHeld(Mine, {}, ["connections", "thing"]);
	const places = usePlaces();
	const entriesOf = (connections: readonly Connection[], shared: Entry["shared"]) =>
		byService(connections).map((accounts): Entry => {
			const [{ added, service }] = accounts as [Connection];
			const { title } = words(service, added);
			return {
				key: `${shared?.thing ?? "mine"} ${service}`,
				service,
				title,
				names: namesOf(accounts, title),
				icon: iconOf(service, added?.url),
				shared,
			};
		});
	const own = mine.kind === "ready" ? mine.held.data : undefined;
	return {
		loading: mine.kind === "loading" || places === undefined,
		/** The thing everybody's own accounts hang on. */
		personal: own?.thing || undefined,
		entries: [
			...entriesOf(own?.connections ?? [], undefined),
			...(places ?? []).flatMap(({ connections, name, thing, workspace }) =>
				thing ? entriesOf(connections, { workspace, thing, place: name }) : [],
			),
		],
	};
}

/** The lowest score that counts: letters merely in order are no match. */
const MATCH = 50;
const scoreOf = (query: string, { names, title }: Entry) =>
	Math.max(...[title, ...names].map((name) => rankLabel(query, name)));

/** The page of "Open a connection…". */
function Connected() {
	const { t } = useMessages(messages);
	const page = useConnectionsPage();
	const query = useCommandMenuQuery().trim();
	const { entries, loading } = useEntries();
	const found = entries.filter((one) => query === "" || scoreOf(query, one) >= MATCH);
	const own = found.filter(({ shared }) => !shared);
	const team = found.filter(({ shared }) => shared);
	if (entries.length === 0 && !loading)
		return (
			<CommandGroup title={messages.message("nothingConnected")}>
				<CommandItem icon={AddIcon} onPick={() => page?.open({ kind: "add" })} title={t("addConnection")} />
			</CommandGroup>
		);
	return (
		<>
			{own.length > 0 ? (
				<CommandGroup title={messages.message("onlyYou")}>
					{own.map(({ icon, key, names, service, title }) => (
						<CommandItem
							hint={names.join(", ")}
							icon={icon}
							key={key}
							onPick={() => page?.open({ kind: "service", service })}
							title={title}
						/>
					))}
				</CommandGroup>
			) : null}
			{team.length > 0 ? (
				<CommandGroup title={messages.message("withTeam")}>
					{team.map(({ icon, key, names, service, shared, title }) =>
						shared ? (
							<CommandItem
								hint={names.join(", ")}
								icon={icon}
								key={key}
								onPick={() =>
									page?.open({
										kind: "service",
										service,
										shared: { workspace: shared.workspace, thing: shared.thing },
									})
								}
								title={`${title} ${t("inPlace", shared.place)}`}
							/>
						) : null,
					)}
				</CommandGroup>
			) : null}
		</>
	);
}

/** The page of "Shared connections…": the places that share some. */
function SharedPlaces() {
	const { t } = useMessages(messages);
	const page = useConnectionsPage();
	const query = useCommandMenuQuery().trim();
	const places = usePlaces();
	if (!places) return null;
	const sharing = places.filter(({ connections, thing }) => thing && connections.length > 0);
	return (
		<CommandGroup title={messages.message(sharing.length > 0 ? "sharedName" : "nothingShared")}>
			{sharing
				.filter(({ name }) => query === "" || rankLabel(query, name) >= MATCH)
				.map(({ connections, name, thing, workspace }) => (
					<CommandItem
						hint={t("accounts", connections.length)}
						icon={GroupIcon}
						key={thing}
						onPick={() =>
							page?.open({
								kind: "service",
								service: connections[0]!.service,
								shared: { workspace, thing: thing! },
							})
						}
						title={name}
					/>
				))}
		</CommandGroup>
	);
}

/** The page a row of Cmd+K opens, by its piece of the address. No message carries one: `@` never offers it. */
const Subject = obj({ workspace: str<WorkspaceId>(), thing: str<PersonalId>(), piece: arr(str()) });
type Subject = Static<typeof Subject>;
const ConnectedMention = defineMentionType(connectionsPlugin.id("connected"), Subject);

function Source(props: SourceProps<Subject>) {
	return props.purpose === "open" && props.base ? <Matching {...props} /> : <Nothing {...props} />;
}
function Nothing({ query, report }: SourceProps<Subject>) {
	useEffect(() => report({ query, items: [], done: true }), [query, report]);
	return null;
}
const ROWS = 20;
function Matching({ query, report, where }: SourceProps<Subject>) {
	const { t } = useMessages(messages);
	const { entries, loading, personal } = useEntries();
	const items = entries.flatMap((one): SourceItem<Subject>[] => {
		const { icon, key, names, service, shared, title } = one;
		const score = scoreOf(query, one);
		if (score < MATCH || !personal) return [];
		const page: Page = { kind: "service", service, ...(shared ? { shared } : {}) };
		return [
			{
				key,
				subject: { workspace: where.workspace, thing: personal, piece: [...shape.format(page)] },
				label: title,
				hint: [...names, shared ? t("inPlace", shared.place) : t("onlyYou")].join(", "),
				icon,
				score,
			},
		];
	});
	const found = { query, items: items.sort((a, b) => b.score - a.score).slice(0, ROWS), done: !loading };
	const tell = useEffectEvent(() => report(found));
	/** What it found, as text: each render makes the list anew, and only another one is told. */
	const now = JSON.stringify(found);
	// biome-ignore lint/correctness/useExhaustiveDependencies: see `now`
	useEffect(() => tell(), [now, report]);
	return null;
}

export function connectionCommands(self: FacetSelf) {
	for (const one of [OpenOwn, OpenShared, OpenOne, Add]) command(self, one);
	pageHold(self, Commands);
	mentionType(self, ConnectedMention, {
		title: messages.message("pageTitle"),
		icon: CableIcon,
		source: Source,
		open: ({ piece, thing, workspace }) => ({
			kind: "target",
			target: { kind: "thing", workspace, thing },
			to: { kind: "app", app: CodingApp, piece },
		}),
	});
}
