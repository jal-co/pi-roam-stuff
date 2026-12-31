// What is connected, whose it is, and what an agent wrote.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { cn } from "../cn.ts";
import type { Connection } from "../contract.ts";
import { PlusIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Alert, Button, Item } from "../primitives.web.ts";
import { byService, namesOf, troubleOf } from "./accounts.ts";
import { Tile, useServiceWords } from "./parts.tsx";
import type { Place } from "./places.ts";
import { type Page, type Shared, useConnectionsPage } from "./route.ts";
import type { Connecting } from "./use-connect.ts";
import { WrittenConnectors } from "./written.tsx";

export function ConnectionsList({
	connecting,
	connections,
	nothing,
	page,
	places,
}: {
	readonly connecting: Connecting;
	/** The person's own, `undefined` while there is nothing to show but `nothing`. */
	readonly connections: readonly Connection[] | undefined;
	readonly nothing: ReactNode;
	readonly page: Page;
	readonly places: readonly Place[] | undefined;
}) {
	const { t } = useMessages(messages);
	const to = useConnectionsPage();
	const shared = (places ?? []).filter((one) => one.thing && one.connections.length > 0);
	const adding = page.kind === "overview" || page.kind === "add";
	return (
		<div className="flex flex-col gap-6 px-3 pt-6 pb-8">
			<header className="flex items-center justify-between gap-2 ps-2">
				<h1 className="text-base font-medium">{t("pageTitle")}</h1>
				<Button aria-current={adding ? "page" : undefined} asChild size="small" variant="outline">
					<a href={to?.href({ kind: "add" })}>
						<PlusIcon />
						{t("add")}
					</a>
				</Button>
			</header>
			{connections === undefined ? (
				<div className="ps-2">{nothing}</div>
			) : (
				<>
					<News connecting={connecting} />
					{connections.length > 0 ? (
						<Group title={t("onlyYou")}>
							{byService(connections).map((accounts) => (
								<Row accounts={accounts} key={accounts[0]?.service} page={page} />
							))}
						</Group>
					) : null}
					{shared.length > 0 ? (
						<Group title={t("withTeam")}>
							{shared.flatMap(({ connections: there, name, thing, workspace }) =>
								byService(there).map((accounts) => (
									<Row
										accounts={accounts}
										key={`${thing} ${accounts[0]?.service}`}
										page={page}
										place={name}
										shared={{ thing: thing!, workspace }}
									/>
								)),
							)}
						</Group>
					) : null}
					{connections.length === 0 && shared.length === 0 && places ? (
						<p className="px-2 text-pretty text-muted-foreground">{t("friendly")}</p>
					) : null}
					<WrittenConnectors services={connecting.services} />
				</>
			)}
		</div>
	);
}

export function Group({ children, title }: { readonly children: ReactNode; readonly title: string }) {
	return (
		<section aria-label={title} className="flex flex-col gap-1">
			<h2 className="px-2 text-xs text-muted-foreground">{title}</h2>
			<ul className="flex flex-col gap-0.5">{children}</ul>
		</section>
	);
}

function Row({
	accounts,
	page,
	place,
	shared,
}: {
	readonly accounts: readonly Connection[];
	readonly page: Page;
	readonly place?: string;
	readonly shared?: Shared;
}) {
	const { t } = useMessages(messages);
	const words = useServiceWords();
	const to = useConnectionsPage();
	const [first] = accounts as [Connection];
	const { added, service } = first;
	const { title } = words(service, added);
	const trouble = accounts.map(troubleOf).find(Boolean);
	const names = namesOf(accounts, title);
	const about = trouble
		? t(trouble)
		: [...names, ...(place ? [t("inPlace", place)] : [])].join(", ") || t("connected");
	const open =
		(page.kind === "service" || page.kind === "connect") &&
		page.service === service &&
		page.shared?.thing === shared?.thing;
	return (
		<li data-service={service}>
			<Item.Root asChild size="small" variant={open ? "muted" : "plain"}>
				<a
					aria-current={open ? "page" : undefined}
					className="pointer-coarse:min-h-11"
					href={to?.href({ kind: "service", service, ...(shared ? { shared } : {}) })}
				>
					<Item.Media>
						<Tile name={title} service={service} url={added?.url} />
					</Item.Media>
					<Item.Content>
						<Item.Title className="truncate">{title}</Item.Title>
						<Item.Description className={cn("truncate", trouble && "text-warning")}>{about}</Item.Description>
					</Item.Content>
				</a>
			</Item.Root>
		</li>
	);
}

/** How a sign-in ended that another window, or one closed since, started. */
function News({ connecting }: { readonly connecting: Connecting }) {
	const { t } = useMessages(messages);
	const wordsOf = useServiceWords();
	const { mine, problem, result } = connecting;
	// This window's own failure stands where it was tried.
	if (!result || problem) return null;
	const { added, service, status } = result;
	const { title } = wordsOf(service, added ?? mine.find((one) => one.service === service)?.added);
	const done = status === "done";
	return (
		<Alert.Root role={done ? "status" : "alert"} tone={done ? "positive" : "danger"}>
			<Alert.Description>
				{done ? t("nowConnected", title) : `${t("didntConnect", title)} ${t(result.why ?? "unfinished")}`}
			</Alert.Description>
			<Alert.Actions>
				<Button onClick={() => connecting.show(result)} size="small" variant="outline">
					{t(done ? "show" : "retry")}
				</Button>
			</Alert.Actions>
		</Alert.Root>
	);
}
