// The card an agent shows in the chat: the services it named, or all that is connected. It keeps only the names; what is
// connected is looked up anew for whoever reads it, so nobody sees another person's accounts here.
import { useHeld, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { EntryRendererProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { FEATURED, type PackService } from "../added.ts";
import { type Connection, Mine } from "../contract.ts";
import { PlusIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { visible } from "../pack.ts";
import { Button, Item } from "../primitives.web.ts";
import { SERVICE_IDS, type ServiceId } from "../services.ts";
import { byService, namesOf, troubleOf } from "./accounts.ts";
import { useWords } from "./drawn.tsx";
import { featuredLine, Rows, Tile, useServiceWords } from "./parts.tsx";
import { usePlaces } from "./places.ts";
import { useConnectionsPage } from "./route.ts";

/** A service somebody can connect here, by a name the page of the connections knows it by. */
interface Known {
	readonly key: string;
	readonly title: string;
	readonly line: string;
	readonly service: ServiceId;
	readonly url: string;
}
interface Row extends Known {
	readonly own: readonly Connection[];
	/** The places that share an account of it. */
	readonly places: readonly string[];
}

const plainName = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** The one an agent means: by its name, or by the one that name is a part of, such as "Outlook Mail". */
export function meant<T extends { readonly key: string; readonly title: string }>(name: string, all: readonly T[]) {
	const wanted = plainName(name);
	if (wanted === "") return undefined;
	const names = all.map((one) => ({ one, title: plainName(one.title) }));
	return (
		names.find(({ one, title }) => title === wanted || plainName(one.key) === wanted) ??
		names
			.filter(({ title }) => title.length > 2 && wanted.startsWith(title))
			.sort((a, b) => b.title.length - a.title.length)[0]
	)?.one;
}

export function ConnectionsEntry({ entry }: EntryRendererProps<{ readonly services: string[] }>) {
	const me = useMe();
	return me?.kind === "person" ? <Card names={entry.data.services} /> : null;
}

function Card({ names }: { readonly names: readonly string[] }) {
	const { t } = useMessages(messages);
	const words = useServiceWords();
	const say = useWords();
	const mine = useHeld(Mine, {}, ["connections", "services"]);
	const places = usePlaces();
	const page = useConnectionsPage();
	if (mine.kind !== "ready" || !places || !page) return null;
	const { connections, services } = mine.held.data;
	const packed = ({ line, pack, title, url }: PackService): Known => ({
		key: pack,
		title,
		line: line ? say(line) : "",
		service: "",
		url,
	});
	const offered: Known[] = [
		...SERVICE_IDS.map((service) => ({ key: service, service, url: "", ...words(service) })),
		...services.map(packed),
		...FEATURED.map(({ name, url }) => ({ key: name, title: name, line: t(featuredLine(name)), service: "", url })),
	];
	const own = byService(connections);
	const shared = places.flatMap((place) => byService(place.connections).map((accounts) => ({ accounts, place })));
	const isOf = (known: Known, { added, service }: Connection) =>
		service === known.service || (added !== undefined && (added.url === known.url || added.pack === known.key));
	const rowOf = (known: Known): Row => ({
		...known,
		own: connections.filter((one) => isOf(known, one)),
		places: [...new Set(shared.filter(({ accounts }) => isOf(known, accounts[0]!)).map(({ place }) => place.name))],
	});
	/** Services somebody added by an address are known by what is connected alone. */
	const there = [...own, ...shared.map(({ accounts }) => accounts)].map((accounts): Known => {
		const [{ added, service }] = accounts as [Connection];
		return { key: service, service, url: added?.url ?? "", ...words(service, added) };
	});
	const all = [...offered, ...there];
	const rows =
		names.length > 0
			? names.map((name) => ({ name, known: meant(name, all) }))
			: there.map((known) => ({ name: known.title, known }));
	const seen = new Set<string>();
	const shown = rows.filter(({ known, name }) => {
		const key = known ? plainName(known.title) : name;
		return !seen.has(key) && seen.add(key);
	});
	return (
		<section aria-label={t("pageTitle")} className="font-sans text-sm" data-ui="connections">
			<Rows>
				{shown.map(({ known, name }) =>
					known ? (
						<Service asked={names.length > 0} key={known.key} row={rowOf(known)} />
					) : (
						<li key={name}>
							<Item.Root size="small">
								<Item.Media>
									<Tile name={visible(name)} service="" />
								</Item.Media>
								<Item.Content>
									<Item.Title>{visible(name)}</Item.Title>
									<Item.Description>{t("cardUnknown")}</Item.Description>
								</Item.Content>
								<Item.Actions>
									<Button
										onClick={() => page.open({ kind: "add", words: name })}
										size="small"
										variant="outline"
									>
										{t("search")}
									</Button>
								</Item.Actions>
							</Item.Root>
						</li>
					),
				)}
				{names.length === 0 ? (
					<li>
						<Item.Root size="small">
							<Item.Content>
								<Item.Description>{t(shown.length > 0 ? "cardMore" : "friendly")}</Item.Description>
							</Item.Content>
							<Item.Actions>
								<Button onClick={() => page.open({ kind: "add" })} size="small" variant="outline">
									{t("addConnection")}
								</Button>
							</Item.Actions>
						</Item.Root>
					</li>
				) : null}
			</Rows>
		</section>
	);
}

/** `asked`: the agent named it, perhaps for one more account. The list of everything connected stays short. */
export function Service({ asked, row }: { readonly asked: boolean; readonly row: Row }) {
	const { t } = useMessages(messages);
	const { key, line, own, places, title, url } = row;
	const [first] = own;
	const trouble = own.map(troubleOf).find(Boolean);
	const page = useConnectionsPage();
	const names = namesOf(own, title);
	const shared = places.map((place) => t("inPlace", place)).join(", ");
	const connected = own.length > 0 || places.length > 0;
	const about = [
		...(own.length > 0 ? [names.length > 0 ? names.join(", ") : t("connected"), t("onlyYou")] : []),
		...(shared ? [`${t("withTeam")} ${shared}`] : []),
	].join(", ");
	return (
		<li>
			<Item.Root size="small">
				<Item.Media>
					<Tile name={title} service={first?.service ?? row.service} url={first?.added?.url ?? url} />
				</Item.Media>
				<Item.Content>
					<Item.Title>{title}</Item.Title>
					{trouble ? (
						<Item.Description className="text-warning">{t(trouble)}</Item.Description>
					) : (
						<Item.Description>{connected ? about : line}</Item.Description>
					)}
				</Item.Content>
				<Item.Actions>
					{asked && first && first.added?.signIn !== "none" ? (
						<Button
							aria-label={`${title}: ${t("anotherAccount")}`}
							iconOnly
							onClick={() =>
								page?.open({
									kind: "connect",
									service: first.service,
									...(first.added ? { another: true as const } : {}),
								})
							}
							size="small"
							title={t("anotherAccount")}
							variant="ghost"
						>
							<PlusIcon />
						</Button>
					) : null}
					{first ? (
						<Button
							aria-label={t("cardOpenName", title)}
							onClick={() => page?.open({ kind: "service", service: first.service })}
							size="small"
							variant="outline"
						>
							{t(trouble === "lapsed" ? "signInAgain" : "cardOpen")}
						</Button>
					) : (
						<Button
							aria-label={t("connectName", title)}
							onClick={() => page?.open({ kind: "start", name: key })}
							size="small"
							variant={connected ? "outline" : "primary"}
						>
							{t("connect")}
						</Button>
					)}
				</Item.Actions>
			</Item.Root>
		</li>
	);
}
