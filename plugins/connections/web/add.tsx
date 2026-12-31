// Finding a service: Pi's own, a few well-known ones, a public directory, or an address. What the directory says is text
// by others, shown as plain text beside the server's real address; the server itself is asked before anything is added.
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { type Added, BEARER, FEATURED, type Found, hostOf, type PackService, type Unfit } from "../added.ts";
import type { Connection } from "../contract.ts";
import { SearchIcon, XIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Button, ErrorLine, Field, Input, InputGroup, Item, Loading } from "../primitives.web.ts";
import { SERVICE_IDS, SERVICES, type ServiceId } from "../services.ts";
import { AppsThrough, type Through } from "./apps.tsx";
import { useWords } from "./drawn.tsx";
import { AddYourOwn } from "./own.tsx";
import { Back, featuredLine, Pending, Rows, Sheet, Tile, Titled, useServiceWords } from "./parts.tsx";
import type { Manage } from "./places.ts";
import { SuggestSwitch } from "./written.tsx";

const DIRECTORY = "https://integrations.sh";
/** Whether a person typed or pasted a server's address rather than a service's name. */
export const isAddress = (text: string): boolean =>
	/^https?:\/\/\S+$/i.test(text) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?\/\S+$/i.test(text);
/** How long nobody types before the directory is asked. */
const STILL_MS = 500;

export const foundOf = ({ domain, name, url }: (typeof FEATURED)[number]): Found => ({
	name,
	about: "",
	domain,
	url,
	header: BEARER,
	keyed: false,
});

export type Look = {
	/** The address being asked now. */
	readonly at: string;
	readonly failed: { readonly at: string; readonly why: Unfit | "lookFailed" } | undefined;
	/** `pack`: for a service used through that pack's actions. */
	look(
		url: string,
		about?: { readonly found?: Found; readonly pack?: string | undefined; readonly name?: string },
	): Promise<void>;
};
/** Asks a server what signing in to it takes. */
export function useLook(manage: Manage | undefined, onOffer: (added: Added) => void): Look {
	const action = useAction(manage);
	const [at, setAt] = useState("");
	const [failed, setFailed] = useState<Look["failed"]>();
	/** The answer to an earlier press doesn't count any more. */
	const turn = useRef(0);
	return {
		at,
		failed,
		look: async (url, { found, name, pack } = {}) => {
			if (!manage) return;
			const mine = ++turn.current;
			setFailed(undefined);
			setAt(url);
			const result = await action.overlap((ctx) =>
				manage.look(
					{ url, ...(found ? { found } : {}), ...(pack ? { pack } : {}), ...(name ? { name } : {}) },
					ctx,
				),
			);
			if (turn.current !== mine) return;
			setAt("");
			if (result.kind !== "done") setFailed({ at: url, why: "lookFailed" });
			else if (result.value.unfit) setFailed({ at: url, why: result.value.unfit });
			else onOffer(result.value.added);
		},
	};
}

export function AddPage({
	autoFocus = false,
	connections,
	looking,
	manage,
	onBack,
	onConnect,
	open,
	services = [],
	through = [],
	words: first = "",
}: {
	/** Straight to typing, where somebody asked for one more. */
	readonly autoFocus?: boolean;
	/** What is there already isn't offered. */
	readonly connections: readonly Connection[];
	readonly looking: Look;
	readonly manage: Manage;
	readonly onBack: () => void;
	readonly onConnect: (service: ServiceId) => void;
	/** The pack whose service was pressed: its address is asked for at once. */
	readonly open?: string | undefined;
	/** Those used through a pack's actions. */
	readonly services?: readonly PackService[];
	/** What is connected through another service: listed first, as it needs no connecting. */
	readonly through?: readonly Through[];
	/** What the search starts with. */
	readonly words?: string;
}) {
	const { t } = useMessages(messages);
	const [words, setWords] = useState(first);
	const searching = useAction(manage);
	const [found, setFound] = useState<{ readonly words: string; readonly all: readonly Found[] | undefined }>();
	const wanted = words.trim();
	/** An address goes to its server alone, not to the directory. */
	const typed = isAddress(wanted);
	const latest = useRef("");
	latest.current = wanted;
	const search = useEffectEvent(async () => {
		const result = await searching.overlap((ctx) => manage.search({ words: wanted }, ctx));
		if (latest.current === wanted)
			setFound({ words: wanted, all: result.kind === "done" ? result.value : undefined });
	});
	useEffect(() => {
		if (wanted.length < 2 || typed) return;
		const timer = setTimeout(() => void search(), STILL_MS);
		return () => clearTimeout(timer);
	}, [typed, wanted]);

	const matches = (name: string) => name.toLowerCase().includes(wanted.toLowerCase());
	const known = SERVICE_IDS.filter((service) => matches(SERVICES[service].title));
	/** Someone looking for Jira finds Atlassian by its line. */
	const featured = FEATURED.filter(({ name }) => matches(name) || matches(t(featuredLine(name))));
	const answered = wanted.length >= 2 && found?.words === wanted ? found : undefined;
	const all = answered?.all ?? [];
	/** A ready service stands for what the directory lists at its hosts. */
	const isAt = ({ hosts = [] }: PackService, { url }: Found) => url !== "" && hosts.includes(hostOf(url));
	const packed = services.filter((one) => matches(one.title) || all.some((found) => isAt(one, found)));
	const hits = all.filter(
		(found) => !featured.some(({ url }) => url === found.url) && !packed.some((one) => isAt(one, found)),
	);
	const usable = hits.filter(({ url }) => url !== "");
	const others = hits.filter(({ url }) => url === "");
	const isThrough = through.some(({ connection }) => connection.apps?.all.some(({ title }) => matches(title)));
	const hit = (one: Found, about: string) => (
		<Hit
			key={`${one.domain} ${one.url}`}
			about={one.about}
			failed={looking.failed?.at === one.url ? t(looking.failed.why) : undefined}
			line={about}
			name={one.name}
			onConnect={() => looking.look(one.url, { found: one })}
			pending={looking.at === one.url}
			service=""
			url={one.url}
		/>
	);
	return (
		<>
			<Back onBack={onBack} />
			<div className="flex flex-col gap-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2 className="text-lg font-medium">{t("addTitle")}</h2>
					<AddYourOwn looking={looking} />
				</div>
				<InputGroup.Root>
					<InputGroup.Addon>
						<SearchIcon />
					</InputGroup.Addon>
					<Input
						aria-label={t("findPlaceholder")}
						autoComplete="off"
						autoFocus={autoFocus}
						onChange={(event) => setWords(event.currentTarget.value)}
						placeholder={t("findPlaceholder")}
						value={words}
					/>
					{words === "" ? null : (
						<InputGroup.Addon align="end">
							<Button
								aria-label={t("clearSearch")}
								iconOnly
								onClick={() => setWords("")}
								size="tiny"
								variant="ghost"
							>
								<XIcon />
							</Button>
						</InputGroup.Addon>
					)}
				</InputGroup.Root>
				<p className="text-pretty text-muted-foreground">
					{t("directoryLine")}{" "}
					<a className="underline underline-offset-2" href={DIRECTORY} rel="noopener noreferrer" target="_blank">
						integrations.sh
					</a>
				</p>
			</div>
			{typed
				? null
				: through.map((one) => <AppsThrough key={one.connection.account} matches={matches} through={one} />)}
			{wanted === "" ? (
				<Offers connections={connections} looking={looking} onConnect={onConnect} services={services} />
			) : null}
			{typed ? (
				<Rows>
					<Hit
						failed={looking.failed?.at === wanted ? t(looking.failed.why) : undefined}
						line={t("byAddressLine")}
						name={wanted}
						onConnect={() => looking.look(wanted)}
						pending={looking.at === wanted}
						service=""
						url={wanted}
					/>
				</Rows>
			) : null}
			{wanted !== "" && known.length + featured.length + packed.length + usable.length > 0 ? (
				<Titled title={t("direct")}>
					<Rows>
						{known.map((service) => (
							<Hit
								key={service}
								line={hostOf(SERVICES[service].url)}
								name={SERVICES[service].title}
								onConnect={() => onConnect(service)}
								service={service}
							/>
						))}
						{featured.map((one) => hit(foundOf(one), hostOf(one.url)))}
						{packed.map((one) => (
							<OwnAddress key={one.pack} looking={looking} one={one} open={one.pack === open} />
						))}
						{usable.map((one) => hit(one, hostOf(one.url)))}
					</Rows>
				</Titled>
			) : null}
			{wanted.length >= 2 && !typed && !answered ? <Loading aria-live="polite">{t("searching")}</Loading> : null}
			<ErrorLine text={answered && !answered.all ? t("searchFailed") : undefined} />
			{answered?.all && !isThrough && known.length + featured.length + packed.length + hits.length === 0 ? (
				<p className="text-muted-foreground">{t("nothingFound")}</p>
			) : null}
			{others.length > 0 ? (
				<Titled title={t("notYet")}>
					<Rows>
						{others.map((one) => (
							<Hit key={one.domain} line={t("notYetLine")} name={one.name} service="" />
						))}
					</Rows>
				</Titled>
			) : null}
		</>
	);
}

/** What stands there before anybody types: Pi's own services, the packs' and a few well-known ones. */
function Offers({
	connections,
	looking,
	onConnect,
	services,
}: {
	readonly connections: readonly Connection[];
	readonly looking: Look;
	readonly onConnect: (service: ServiceId) => void;
	readonly services: readonly PackService[];
}) {
	const { t } = useMessages(messages);
	const words = useServiceWords();
	const say = useWords();
	const has = (url: string) => connections.some(({ added }) => added?.url === url);
	const failedAt = (url: string) => (looking.failed?.at === url ? t(looking.failed.why) : undefined);
	return (
		<>
			<Titled title={t("offersTitle")}>
				<Rows>
					{SERVICE_IDS.filter((service) => !connections.some((one) => one.service === service)).map((service) => {
						const { line, title } = words(service);
						return (
							<Hit
								key={service}
								line={line}
								name={title}
								onConnect={() => onConnect(service)}
								service={service}
							/>
						);
					})}
					{services
						.filter(
							({ pack, url, written }) =>
								!written && !has(url) && !connections.some(({ added }) => added?.pack === pack),
						)
						.map((one) => (
							<OwnAddress key={one.pack} line={one.line && say(one.line)} looking={looking} one={one} />
						))}
					{FEATURED.filter(({ url }) => !has(url)).map((one) => (
						<Hit
							failed={failedAt(one.url)}
							key={one.url}
							line={t(featuredLine(one.name))}
							name={one.name}
							onConnect={() => looking.look(one.url, { found: foundOf(one) })}
							pending={looking.at === one.url}
							service=""
							url={one.url}
						/>
					))}
				</Rows>
			</Titled>
			<SuggestSwitch />
		</>
	);
}

/** An MCP server is found by its address, a pack's own actions by the pack. */
export const lookAtPack = (looking: Look, { mcp, pack, url }: PackService) => looking.look(url, mcp ? {} : { pack });

/** A service used through a pack's actions. Where everybody has an address of their own, it is asked for first. */
function OwnAddress({
	line,
	looking,
	one,
	open = false,
}: {
	/** What it is for, where that says more than where it is. */
	readonly line?: string | undefined;
	readonly looking: Look;
	readonly one: PackService;
	readonly open?: boolean;
}) {
	const { t } = useMessages(messages);
	const { app, key, pack, title, url, written } = one;
	const [asked, setAsked] = useState(open);
	const [address, setAddress] = useState("");
	const at = url || address;
	const failed = at !== "" && looking.failed?.at === at ? t(looking.failed.why) : undefined;
	return (
		<Hit
			failed={failed}
			line={
				line ??
				[
					url ? hostOf(url) : t("ownAddressLine"),
					...(url && (app || key) ? [t(app ? "withOwnApp" : "withKey")] : []),
					...(written ? [t("writtenTag")] : []),
				].join(", ")
			}
			name={title}
			onConnect={() => (url ? lookAtPack(looking, one) : setAsked(true))}
			pending={at !== "" && looking.at === at}
			service=""
			url={url}
		>
			{asked ? (
				<form
					className="flex items-end gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						looking.look(address, { pack });
					}}
				>
					<Field.Root className="flex-1">
						<Field.Label>{t("ownAddress", title)}</Field.Label>
						<Input
							autoComplete="off"
							autoFocus
							inputMode="url"
							onChange={(event) => setAddress(event.currentTarget.value)}
							placeholder={`https://${written ? "name" : pack}.example.com`}
							value={address}
						/>
					</Field.Root>
					<Button disabled={address.trim() === ""} type="submit" variant="outline">
						{t("pasteSend")}
					</Button>
				</form>
			) : null}
		</Hit>
	);
}

function Hit({
	about,
	children,
	failed,
	line,
	name,
	onConnect,
	pending = false,
	service,
	url,
}: {
	readonly about?: string;
	readonly children?: ReactNode;
	readonly failed?: string | undefined;
	readonly line: string;
	readonly name: string;
	/** Left out for one that can't be connected. */
	readonly onConnect?: () => void;
	readonly pending?: boolean;
	readonly service: ServiceId;
	readonly url?: string;
}) {
	const { t } = useMessages(messages);
	return (
		<li className="flex flex-col">
			<Item.Root size="small">
				<Item.Media>
					<Tile name={name} service={service} url={url} />
				</Item.Media>
				<Item.Content>
					<Item.Title>{name}</Item.Title>
					<Item.Description>{line}</Item.Description>
					{about ? <Item.Description className="line-clamp-2">{about}</Item.Description> : null}
				</Item.Content>
				{onConnect ? (
					<Item.Actions>
						<Pending
							aria-label={t("connectName", name)}
							onClick={onConnect}
							pending={pending}
							size="small"
							variant="outline"
						>
							{t("connect")}
						</Pending>
					</Item.Actions>
				) : null}
			</Item.Root>
			{children || failed ? (
				<div className="flex flex-col gap-3 px-3 pt-1 pb-3">
					{children}
					<ErrorLine text={failed} />
				</div>
			) : null}
		</li>
	);
}

/** Another key for a service that is there already: hidden, and gone from the page once it is sent. */
export function KeySheet({
	header,
	onClose,
	onKey,
	title,
}: {
	readonly header: string;
	readonly onClose: () => void;
	readonly onKey: (key: string) => void;
	readonly title: string;
}) {
	const { t } = useMessages(messages);
	const id = useId();
	const [key, setKey] = useState("");
	return (
		<Sheet line={t("needsKey")} onClose={onClose} title={title}>
			<form
				className="flex flex-col gap-4"
				onSubmit={(event) => {
					event.preventDefault();
					onKey(key);
					setKey("");
					onClose();
				}}
			>
				<Field.Root>
					<Field.Label htmlFor={id}>{t("keyLabel")}</Field.Label>
					<Input
						autoComplete="off"
						autoFocus
						id={id}
						onChange={(event) => setKey(event.currentTarget.value)}
						type="password"
						value={key}
					/>
					<Field.Description>{t("keyLine", header)}</Field.Description>
				</Field.Root>
				<div className="flex justify-end gap-2">
					<Button onClick={onClose} variant="ghost">
						{t("cancel")}
					</Button>
					<Button disabled={key.trim() === ""} type="submit">
						{t("connect")}
					</Button>
				</div>
			</form>
		</Sheet>
	);
}
