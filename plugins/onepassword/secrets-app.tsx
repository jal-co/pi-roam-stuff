// The Secrets page: the items of 1Password by category, a switch for those agents use without asking, and what was typed in
// for agents, which Roam Secrets keeps.
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { type AppProps, homePath, plugin, useComponent, useLinkHref, useLinks, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ReactNode, useId, useState } from "react";
import type { ItemRef, PageState } from "./contract.ts";
import { groupsOf, keyOf, type Row } from "./groups.ts";
import {
	ArrowLeftIcon,
	Button,
	ChevronRightIcon,
	cn,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	ErrorLine,
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
	Loading,
	RefreshCwIcon,
	SearchIcon,
	Switch,
	XIcon,
} from "./kit/kit.js";
import { messages } from "./messages.ts";
import { CantRead } from "./sign-in.tsx";
import { useSecretsPage } from "./use-page.ts";

/** Roam Secrets' list of what was typed in, if it is installed. It draws nothing while there is none. */
const TypedIn = plugin("roam.secrets").component<Record<never, never>>("saved-list");

/** A list this short is open from the start. */
const SHORT = 12;

export function SecretsAppView(_props: AppProps) {
	const { t } = useMessages(messages);
	const me = useMe();
	if (me === undefined) return null;
	return <Frame>{me.kind === "person" && me.owner ? <OwnerPage /> : <p className="text-muted-foreground">{t("onlyOwner")}</p>}</Frame>;
}

function OwnerPage() {
	const { t } = useMessages(messages);
	const { state, act, pending, error } = useSecretsPage(true);
	const Typed = useComponent(TypedIn);
	const refresh = () => void act((on, ctx) => on.read({ fresh: true }, ctx));
	return (
		<>
			<header className="flex items-start justify-between gap-4">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="text-lg font-medium">{t("title")}</h1>
					<p className="text-pretty text-muted-foreground">{t("subtitle")}</p>
				</div>
				<div className="flex shrink-0 items-center gap-1">
					{state?.own ? (
						<Button disabled={pending} onClick={() => void act((on, ctx) => on.signOut({}, ctx))} size="sm" variant="ghost">
							{t("signOut")}
						</Button>
					) : null}
					<Button aria-label={t("refresh")} disabled={pending || state === undefined} onClick={refresh} size="icon-sm" title={t("refresh")} variant="ghost">
						<RefreshCwIcon className={cn(pending && "animate-spin")} />
					</Button>
				</div>
			</header>
			<ErrorLine text={error} />
			{state === undefined ? (
				error === undefined ? <Loading>{t("loading")}</Loading> : null
			) : state.trouble !== null ? (
				<CantRead
					pending={pending}
					retry={refresh}
					signIn={(token) => act((on, ctx) => on.signIn({ token }, ctx))}
					trouble={state.trouble}
				/>
			) : (
				<>
					<AskFirst disabled={pending} on={state.askFirst} set={(on) => void act((page, ctx) => page.setAskFirst({ on }, ctx))} />
					<Items disabled={pending} set={(ref, on) => void act((page, ctx) => page.setAlways({ ref, on }, ctx))} state={state} />
				</>
			)}
			{Typed === undefined ? null : <Typed />}
		</>
	);
}

function AskFirst({ on, set, disabled }: { readonly on: boolean; readonly set: (on: boolean) => void; readonly disabled: boolean }) {
	const { t } = useMessages(messages);
	const id = useId();
	return (
		<div className="flex items-center justify-between gap-4 border-y py-3">
			<div className="flex min-w-0 flex-col gap-0.5">
				<label className="font-medium" htmlFor={id}>
					{t("askFirst")}
				</label>
				<p className="text-pretty text-muted-foreground" id={`${id}-hint`}>
					{t("askFirstHint")}
				</p>
			</div>
			<Switch aria-describedby={`${id}-hint`} checked={on} disabled={disabled} id={id} onCheckedChange={set} />
		</div>
	);
}

function Items({ state, set, disabled }: { readonly state: PageState; readonly set: (ref: ItemRef, on: boolean) => void; readonly disabled: boolean }) {
	const { t } = useMessages(messages);
	const [query, setQuery] = useState("");
	// Where a row stands is settled when the page opens, so none moves from under the pointer as it is switched.
	const [first] = useState(() => new Set(state.always.map(keyOf)));
	const [turned, setTurned] = useState<Readonly<Record<string, boolean>>>({});
	const on = new Set(state.always.map(keyOf));
	const { allowed, groups } = groupsOf(state, query, first);
	const searching = query.trim() !== "";
	const vaults = new Set(state.items.map(({ vault }) => vault)).size > 1;
	if (state.items.length === 0 && state.always.length === 0) return <p className="text-pretty text-muted-foreground">{t("empty")}</p>;
	const shared = { disabled, on, set, vaults };
	const head = (
		<span aria-hidden="true" className="ms-auto text-xs font-normal text-muted-foreground">
			{t("switchHead")}
		</span>
	);
	return (
		<section className="flex flex-col gap-2">
			<InputGroup>
				<InputGroupAddon>
					<SearchIcon />
				</InputGroupAddon>
				<InputGroupInput aria-label={t("search")} onChange={(event) => setQuery(event.currentTarget.value)} placeholder={t("search")} value={query} />
				{query === "" ? null : (
					<InputGroupAddon align="inline-end">
						<InputGroupButton aria-label={t("clear")} onClick={() => setQuery("")} size="icon-xs">
							<XIcon />
						</InputGroupButton>
					</InputGroupAddon>
				)}
			</InputGroup>
			{allowed.length === 0 && groups.length === 0 ? (
				<p className="py-6 text-center text-muted-foreground">{t("nothing")}</p>
			) : (
				<div className="flex flex-col">
					{allowed.length === 0 ? null : (
						<div className="pb-3">
							<h2 className="flex min-h-11 items-center gap-2 text-sm font-medium">
								{t("allowed")} <Count>{allowed.length}</Count>
								{head}
							</h2>
							<Rows {...shared} name={t("allowed")} rows={allowed} />
						</div>
					)}
					{groups.map(({ name, rows }) => {
						const open = searching || (turned[name] ?? state.items.length <= SHORT);
						return (
							<Collapsible className="border-t first:border-t-0" data-secret-group={name} key={name} onOpenChange={(next: boolean) => setTurned({ ...turned, [name]: next })} open={open}>
								<h2 className="text-sm">
									<CollapsibleTrigger
										className="group/fold flex min-h-11 w-full items-center gap-2 rounded-md text-start font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
										disabled={searching}
									>
										{name} <Count>{rows.length}</Count>
										{searching ? null : <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/fold:rotate-90 motion-reduce:transition-none" />}
										{open ? head : null}
									</CollapsibleTrigger>
								</h2>
								<CollapsibleContent className="pb-3">
									<Rows {...shared} name={name} rows={rows} />
								</CollapsibleContent>
							</Collapsible>
						);
					})}
				</div>
			)}
		</section>
	);
}

const Count = ({ children }: { readonly children: number }) => <span className="font-normal text-muted-foreground tabular-nums">{children}</span>;

function Rows({
	name,
	rows,
	on,
	vaults,
	set,
	disabled,
}: {
	readonly name: string;
	readonly rows: readonly Row[];
	readonly on: ReadonlySet<string>;
	/** Whether to say which vault each is in. */
	readonly vaults: boolean;
	readonly set: (ref: ItemRef, on: boolean) => void;
	readonly disabled: boolean;
}) {
	const { t } = useMessages(messages);
	return (
		<ul aria-label={name} className="flex flex-col">
			{rows.map((row) => {
				const more = [row.gone ? t("gone") : vaults ? row.vaultName : "", row.detail].filter(Boolean).join(", ");
				return (
					<li className="flex min-h-11 items-center gap-3 border-b py-1.5 last:border-b-0" data-secret-item={row.item} key={keyOf(row)}>
						<div className="flex min-w-0 flex-1 flex-col">
							<span className="truncate" title={row.title}>
								{row.title}
							</span>
							{more === "" ? null : <span className="truncate text-xs text-muted-foreground">{more}</span>}
						</div>
						<Switch
							aria-label={`${[row.title, row.detail].filter(Boolean).join(", ")}: ${t("without")}`}
							checked={on.has(keyOf(row))}
							disabled={disabled}
							onCheckedChange={(next: boolean) => set({ vault: row.vault, item: row.item }, next)}
						/>
					</li>
				);
			})}
		</ul>
	);
}

/** The page: the way back to where the reader was, and one column. */
function Frame({ children }: { readonly children: ReactNode }) {
	const { t } = useMessages(messages);
	const route = useRoute();
	const links = useLinks();
	const href = useLinkHref();
	const back = (
		<>
			<ArrowLeftIcon data-icon="inline-start" />
			{t("back")}
		</>
	);
	return (
		<main data-secrets-page="" data-ui="kit" style={{ display: "contents" }}>
			<div className="flex min-h-full w-full flex-col font-sans text-sm text-foreground">
				<div className="p-2 text-muted-foreground">
					{route.kind === "target" || route.kind === "at" ? (
						<Button onClick={() => links.open(route.target, { kind: "app", app: CodingApp })} size="sm" variant="ghost">
							{back}
						</Button>
					) : (
						<Button asChild size="sm" variant="ghost">
							<a href={href(homePath([]))}>{back}</a>
						</Button>
					)}
				</div>
				<div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-2 pb-8 select-text" data-selectable="">
					{children}
				</div>
			</div>
		</main>
	);
}
