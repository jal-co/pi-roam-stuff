// The saved-secrets page: the owner's list of secrets the agents remember, by scope, place and lifetime. Only
// metadata is read from the server; values stay encrypted in Pi's vault and are never sent here. The owner can
// remove a remembered secret.

import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import type { AppProps } from "@earendil-works/pi-roam/v1/web";
import {
	homePath,
	useAction,
	useHeld,
	useLinkHref,
	useLinks,
	useMe,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ReactNode, useEffect, useState } from "react";
import { type SavedSecret, type SecretLifetime, type SecretScope, SecretsBoard } from "./contract.ts";
import { cn } from "./cn.ts";
import { ArrowLeftIcon, KeyRoundIcon, RefreshCwIcon } from "./drawn/icons.js";
import { Badge, Button, Dialog, Empty, ErrorLine, Item, Loading } from "./primitives.web.ts";
import { messages } from "./messages.ts";

const NO_READ = [] as const;
const SCOPE_LABEL: Readonly<Record<SecretScope, "scopeConversation" | "scopeProject" | "scopeGlobal">> = {
	conversation: "scopeConversation",
	project: "scopeProject",
	global: "scopeGlobal",
};
const LIFETIME_LABEL: Readonly<
	Record<SecretLifetime, "lifetimeOnce" | "lifetime10m" | "lifetime1d" | "lifetime1mo" | "lifetimeForever">
> = {
	once: "lifetimeOnce",
	"10m": "lifetime10m",
	"1d": "lifetime1d",
	"1mo": "lifetime1mo",
	forever: "lifetimeForever",
};

function rowKey(row: SavedSecret): string {
	return `${row.scope}|${row.workspace}|${row.name}`;
}

function expiryText(row: SavedSecret, t: (key: "savedOnUse" | "savedNeverExpires") => string): string {
	if (row.expiresAt === null) return row.lifetime === "once" ? t("savedOnUse") : t("savedNeverExpires");
	return new Date(row.expiresAt).toLocaleString();
}

export type SavedSecretsScreenProps = {
	readonly rows: readonly SavedSecret[] | undefined;
	readonly loading: boolean;
	readonly refreshing: boolean;
	readonly removing: boolean;
	readonly error: string | undefined;
	readonly actionError: string | undefined;
	readonly onRefresh: () => void;
	readonly onRemove: (row: SavedSecret) => Promise<boolean>;
};

/** The saved-secrets page's content: title, refresh, loading/empty/error states and rows with remove. */
export function SavedSecretsScreen({
	rows,
	loading,
	refreshing,
	removing,
	error,
	actionError,
	onRefresh,
	onRemove,
}: SavedSecretsScreenProps) {
	const { t } = useMessages(messages);
	const busy = refreshing || removing;
	return (
		<>
			<header className="flex items-start justify-between gap-4">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="flex items-baseline gap-2 text-lg font-medium">
						{t("savedTitle")}
						{rows !== undefined && rows.length > 0 && (
							<span className="text-sm font-normal text-muted-foreground tabular-nums">{rows.length}</span>
						)}
					</h1>
					<p className="text-sm text-pretty text-muted-foreground" data-secrets-count={rows?.length}>
						{t("savedSubtitle")}
					</p>
				</div>
				<Button
					aria-busy={refreshing}
					aria-label={t(refreshing ? "savedRefreshing" : "savedRefresh")}
					data-secrets-refresh=""
					disabled={loading || busy}
					onClick={onRefresh}
					iconOnly size="small"
					title={t("savedRefresh")}
					variant="ghost"
				>
					<RefreshCwIcon className={cn(refreshing && "animate-spin")} />
				</Button>
			</header>
			{error !== undefined && (
				<div className="flex flex-col items-start gap-2">
					<ErrorLine text={error} />
					<Button data-secrets-retry="" onClick={onRefresh} size="small" variant="outline">
						{t("savedRetry")}
					</Button>
				</div>
			)}
			<ErrorLine text={actionError} />
			{rows === undefined && loading ? (
				<Loading data-secrets-loading="">{t("savedLoading")}</Loading>
			) : rows === undefined ? null : rows.length === 0 ? (
				<Empty.Root data-secrets-empty="">
						<Empty.Media>
							<KeyRoundIcon />
						</Empty.Media>
						<Empty.Title>{t("savedEmpty")}</Empty.Title>
						<Empty.Description>{t("savedEmptyHint")}</Empty.Description>
					
				</Empty.Root>
			) : (
				<Rows busy={busy} onRemove={onRemove} rows={rows} />
			)}
		</>
	);
}

/** The remembered secrets, each with Remove, which asks first. */
function Rows({
	rows,
	busy,
	onRemove,
}: {
	readonly rows: readonly SavedSecret[];
	readonly busy: boolean;
	readonly onRemove: SavedSecretsScreenProps["onRemove"];
}) {
	const { t } = useMessages(messages);
	const [confirming, setConfirming] = useState<SavedSecret>();
	return (
		<>
			<ul className="-mx-2.5 flex flex-col">
				{rows.map((row) => (
					<Item.Root asChild data-secret-row={rowKey(row)} key={rowKey(row)} size="small">
						<li className="pointer-fine:hover:bg-muted/60">
							<Item.Content className="min-w-0">
								<Item.Title className="max-w-full">
									<span className="truncate font-mono text-[13px]" data-secret-row-name="">
										{row.name}
									</span>
									<Badge data-secret-row-scope={row.scope}>
										{t(SCOPE_LABEL[row.scope])}
									</Badge>
								</Item.Title>
								<Item.Description className="line-clamp-none [&>*+*]:before:mx-1.5 [&>*+*]:before:content-['·']">
									{row.scope !== "global" && row.location !== "" && <span data-secret-row-location="">{row.location}</span>}
									<span data-secret-row-lifetime={row.lifetime}>{t(LIFETIME_LABEL[row.lifetime])}</span>
									<span className="tabular-nums" data-secret-row-expiry={row.expiresAt === null ? "none" : String(row.expiresAt)}>
										{row.expiresAt === null ? expiryText(row, t) : `${t("savedExpires")} ${expiryText(row, t)}`}
									</span>
								</Item.Description>
							</Item.Content>
							<Item.Actions>
								<Button
									aria-label={`${t("savedRemove")} ${row.name}`}
									className="text-muted-foreground"
									data-secret-remove=""
									disabled={busy}
									onClick={() => setConfirming(row)}
									size="small"
									variant="ghost"
								>
									{t("savedRemove")}
								</Button>
							</Item.Actions>
						</li>
					</Item.Root>
				))}
			</ul>
			{confirming && (
				<Dialog.Root onClose={() => setConfirming(undefined)}>
					<Dialog.Content data-ui="secrets" className="font-sans sm:max-w-md" closeLabel="Close" data-secret-confirm={rowKey(confirming)}>
						<Dialog.Header>
							<Dialog.Title>
								{t("savedRemove")} {confirming.name}
							</Dialog.Title>
							<Dialog.Description>{t("savedRemoveConfirm")}</Dialog.Description>
						</Dialog.Header>
						<Dialog.Footer>
							<Button data-secret-remove-cancel="" onClick={() => setConfirming(undefined)} variant="ghost">
								{t("savedRemoveCancel")}
							</Button>
							<Button
								data-secret-remove-confirm=""
								onClick={() => {
									setConfirming(undefined);
									void onRemove(confirming);
								}}
								variant="danger"
							>
								{t("savedRemoveYes")}
							</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog.Root>
			)}
		</>
	);
}

function Said({ children }: { readonly children: ReactNode }) {
	return (
		<Empty.Root>
				<Empty.Description>{children}</Empty.Description>
			
		</Empty.Root>
	);
}

/** The saved-secrets app: owners see the page; others see why not. */
export function SecretsAppView(_props: AppProps) {
	const { t } = useMessages(messages);
	const me = useMe();
	if (me === undefined) return null;
	if (me.kind !== "person" || !me.owner) {
		return (
			<SecretsPage away="not-owner">
				<Said>{t("savedOnlyOwners")}</Said>
			</SecretsPage>
		);
	}
	return <OwnerBoard />;
}

/** The remembered secrets, read as the page opens, and what it can do with them. */
function useSaved() {
	const { t } = useMessages(messages);
	const board = useHeld(SecretsBoard, {}, NO_READ);
	const boardRef = board.kind === "ready" ? board.held.plain : undefined;
	const load = useAction(boardRef);
	const remove = useAction(boardRef);
	const [rows, setRows] = useState<SavedSecret[] | undefined>(undefined);
	const [loadError, setLoadError] = useState<string | undefined>(undefined);
	const [actionError, setActionError] = useState<string | undefined>(undefined);

	useEffect(() => {
		if (boardRef === undefined) return;
		let cancelled = false;
		void load
			.run((ctx) => boardRef.list({}, ctx))
			.then((result) => {
				if (cancelled) return;
				if (result.kind === "done") {
					setRows(result.value);
					setLoadError(undefined);
				} else if (result.kind === "failed") {
					setLoadError(result.error);
				}
			});
		return () => {
			cancelled = true;
		};
		// `load.run` stays one function for the visit: depending on `load` itself would rerun on every pending flip and loop.
	}, [boardRef, load.run]);

	const onRefresh = () => {
		if (boardRef === undefined || load.pending || remove.pending) return;
		void load
			.run((ctx) => boardRef.list({}, ctx))
			.then((result) => {
				if (result.kind === "done") {
					setRows(result.value);
					setLoadError(undefined);
				} else if (result.kind === "failed") {
					setLoadError(result.error);
				}
			});
	};

	const onRemove = async (row: SavedSecret): Promise<boolean> => {
		if (boardRef === undefined) return false;
		const result = await remove.run(async (ctx) => {
			const removed = await boardRef.remove({ scope: row.scope, workspace: row.workspace, name: row.name }, ctx);
			if (!removed) return false;
			return await boardRef.list({}, ctx);
		});
		if (result.kind === "done") {
			if (result.value === false) {
				setActionError(t("savedRemoveFailed"));
				return false;
			}
			setRows(result.value);
			setActionError(undefined);
			return true;
		}
		if (result.kind === "failed") setActionError(result.error);
		else setActionError(t("savedActionBusy"));
		return false;
	};

	return {
		board,
		screen: {
			actionError,
			error: loadError,
			loading: rows === undefined,
			onRefresh,
			onRemove,
			refreshing: load.pending,
			removing: remove.pending,
			rows,
		} satisfies SavedSecretsScreenProps,
	};
}

function OwnerBoard() {
	const { t } = useMessages(messages);
	const { board, screen } = useSaved();
	if (board.kind === "loading") {
		return (
			<SecretsPage>
				<Loading data-secrets-loading="">{t("savedLoading")}</Loading>
			</SecretsPage>
		);
	}
	if (board.kind === "failed") {
		return (
			<SecretsPage>
				<ErrorLine text={board.error} />
			</SecretsPage>
		);
	}
	if (board.kind === "unavailable") {
		return (
			<SecretsPage>
				<Said>{board.why ?? t("savedNotAvailable")}</Said>
			</SecretsPage>
		);
	}

	return (
		<SecretsPage>
			<SavedSecretsScreen {...screen} />
		</SecretsPage>
	);
}

/** The same secrets on another plugin's page: nothing while there is none. */
export function SavedList() {
	const { t } = useMessages(messages);
	const { rows, error, actionError, refreshing, removing, onRemove } = useSaved().screen;
	if (error === undefined && (rows === undefined || rows.length === 0)) return null;
	return (
		<section className="contents" data-secrets-typed="" data-ui="secrets">
			<div className="flex flex-col gap-2 font-sans text-sm text-foreground">
				<h2 className="font-medium">{t("typedTitle")}</h2>
				<ErrorLine text={actionError ?? error} />
				<Rows busy={refreshing || removing} onRemove={onRemove} rows={rows ?? []} />
			</div>
		</section>
	);
}

/** The app's top-left back control: back to Coding on the current target, or Home at home. */
function SecretsBackButton() {
	const { t } = useMessages(messages);
	const route = useRoute();
	const links = useLinks();
	const href = useLinkHref();
	const label = (
		<>
			<ArrowLeftIcon />
			{t("savedBack")}
		</>
	);
	return route.kind === "target" || route.kind === "at" ? (
		<Button data-secrets-back="" onClick={() => links.open(route.target, { kind: "app", app: CodingApp })} size="small" variant="ghost">
			{label}
		</Button>
	) : (
		<Button asChild data-secrets-back="" size="small" variant="ghost">
			<a href={href(homePath([]))}>{label}</a>
		</Button>
	);
}

/** The app page: the top-left back control and the centered content column. */
function SecretsPage({ children, away }: { readonly children: ReactNode; readonly away?: string }) {
	return (
		<main className="contents" data-secrets-app="" data-secrets-away={away} data-ui="secrets">
			<div className="flex min-h-full w-full flex-col font-sans text-sm text-foreground">
				<div className="p-2 text-muted-foreground">
					<SecretsBackButton />
				</div>
				<div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-2 pb-8 select-text" data-selectable="">
					{children}
				</div>
			</div>
		</main>
	);
}
