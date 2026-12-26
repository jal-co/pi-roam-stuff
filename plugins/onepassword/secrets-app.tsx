// The Secrets page: the items of 1Password by name, a switch for those agents use without asking, and what was typed in
// for agents, which Roam Secrets keeps.
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { type AppProps, homePath, plugin, useComponent, useLinkHref, useLinks, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ReactNode, useId, useState } from "react";
import type { ItemRef, ItemRow, PageState } from "./contract.ts";
import {
	ArrowLeftIcon,
	Button,
	cn,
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

const keyOf = ({ vault, item }: ItemRef) => `${vault}/${item}`;

type Row = Pick<ItemRow, "vault" | "item" | "title" | "vaultName"> & { readonly gone: boolean };

/** The items, those agents may use first. One allowed before and not in 1Password now can still be turned off. */
export function rowsOf({ items, always, trouble }: PageState, query: string): Row[] {
	const allowed = new Set(always.map(keyOf));
	const known = new Set(items.map(keyOf));
	const gone = trouble === null ? always.filter((each) => !known.has(keyOf(each))) : [];
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	return [...gone.map((each) => ({ ...each, gone: true })), ...items.map((each) => ({ ...each, gone: false }))]
		.filter(({ title, vaultName }) => words.every((word) => `${title} ${vaultName}`.toLowerCase().includes(word)))
		.sort((a, b) => Number(allowed.has(keyOf(b))) - Number(allowed.has(keyOf(a))));
}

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
	const id = useId();
	const [query, setQuery] = useState("");
	const allowed = new Set(state.always.map(keyOf));
	const rows = rowsOf(state, query);
	const vaults = new Set(state.items.map(({ vault }) => vault)).size;
	if (state.items.length === 0 && state.always.length === 0) return <p className="text-pretty text-muted-foreground">{t("empty")}</p>;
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
			{rows.length === 0 ? (
				<p className="py-6 text-center text-muted-foreground">{t("nothing")}</p>
			) : (
				<>
					<div aria-hidden="true" className="flex justify-between pt-2 text-xs text-muted-foreground">
						<span>{t("listHead")}</span>
						<span>{t("switchHead")}</span>
					</div>
					<ul className="flex flex-col">
						{rows.map((row, at) => (
							<li className="flex min-h-11 items-center gap-3 border-b py-1.5 last:border-b-0" data-secret-item={row.item} key={keyOf(row)}>
								<span className="min-w-0 flex-1 truncate" id={`${id}-${at}`} title={row.title}>
									{row.title}
								</span>
								{row.gone || vaults > 1 ? (
									<span className="max-w-2/5 shrink-0 truncate text-muted-foreground">{row.gone ? t("gone") : row.vaultName}</span>
								) : null}
								<Switch
									aria-label={`${row.title}: ${t("without")}`}
									checked={allowed.has(keyOf(row))}
									disabled={disabled}
									onCheckedChange={(on: boolean) => set({ vault: row.vault, item: row.item }, on)}
								/>
							</li>
						))}
					</ul>
				</>
			)}
		</section>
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
