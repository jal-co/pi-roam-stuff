// The apps behind an account at a service such as Executor: whose account each uses there, and what agents may do with it.
// The page for adding lists them too: they are connected already.
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import type { AppBehind, Connection, ServiceTool } from "../contract.ts";
import { ChevronDownIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Alert, Collapsible, ErrorLine, Item, Loading } from "../primitives.web.ts";
import { appLogo, fileOf } from "./logos.tsx";
import { Outside, Pending, Rows, Tile, Titled, useServiceWords } from "./parts.tsx";
import type { Manage } from "./places.ts";
import { type Shared, useConnectionsPage } from "./route.ts";

/** An account with apps behind it, and the place that shares it. */
export interface Through {
	readonly connection: Connection;
	readonly shared?: Shared | undefined;
}

/** Those apps by name, each leading to the page with its rules. */
export function AppsThrough({
	matches,
	through: { connection, shared },
}: {
	readonly matches: (name: string) => boolean;
	readonly through: Through;
}) {
	const { t } = useMessages(messages);
	const { title: by } = useServiceWords()(connection.service, connection.added);
	const href = useConnectionsPage()?.href({
		kind: "service",
		service: connection.service,
		...(shared ? { shared } : {}),
	});
	const { all = [], page = "", state } = connection.apps ?? {};
	const shown = all.filter(({ title }) => matches(title));
	if (shown.length === 0 && (all.length > 0 || state === "read" || !matches(""))) return null;
	return (
		<Titled end={page ? <Outside href={page}>{t("appsManage", by)}</Outside> : null} title={t("appsTitle", by)}>
			{shown.length > 0 ? (
				<Rows>
					{shown.map((app) => (
						<li key={app.id}>
							<Item.Root asChild size="small">
								<a href={href}>
									<AppHead app={app} by={by} />
								</a>
							</Item.Root>
						</li>
					))}
				</Rows>
			) : state === "unread" ? (
				<p className="text-pretty text-muted-foreground">
					{t("appsUnread", by)}.{" "}
					<a className="underline underline-offset-2" href={href}>
						{t("show")}
					</a>
				</p>
			) : (
				<Loading>{t("appsReading")}</Loading>
			)}
		</Titled>
	);
}

export function AppsBehind({
	apps: { all, page, state },
	asks,
	by,
	manage,
	onRefresh,
	rules,
	tools,
}: {
	readonly apps: NonNullable<Connection["apps"]>;
	/** Whether Pi may ask there: it does so through a tool that a person can set to Never. */
	readonly asks: boolean;
	/** The service they are at. */
	readonly by: string;
	readonly manage: Manage | undefined;
	readonly onRefresh: (ctx: Parameters<Manage["reconnect"]>[1]) => Promise<unknown>;
	/** The rules for some of the tools. */
	readonly rules: (some: readonly ServiceTool[]) => ReactNode;
	readonly tools: readonly ServiceTool[];
}) {
	const { t } = useMessages(messages);
	const action = useAction(manage);
	const own = new Set(all.flatMap((app) => app.tools));
	const general = tools.filter(({ name }) => !own.has(name));
	const unread = state === "unread" && (all.length === 0 || asks);
	return (
		<>
			<div className="flex flex-wrap items-center gap-2">
				<h3 className="me-auto text-sm font-medium">{t("appsTitle", by)}</h3>
				{manage ? (
					<Pending
						onClick={() => void action.run(onRefresh)}
						pending={action.pending}
						size="small"
						variant="ghost"
					>
						{t("appsRefresh")}
					</Pending>
				) : null}
				{page ? <Outside href={page}>{t("appsManage", by)}</Outside> : null}
			</div>
			<ErrorLine text={action.error} />
			{unread ? (
				<Alert.Root tone="warning">
					<Alert.Title>{t(all.length === 0 ? "appsUnread" : "appsUnreadAccounts", by)}</Alert.Title>
					<Alert.Description>{t("appsUnreadHelp", by)}</Alert.Description>
				</Alert.Root>
			) : null}
			{all.length === 0 && state !== "unread" ? (
				<p className="text-pretty text-muted-foreground">{t(state === "read" ? "appsNone" : "appsReading")}</p>
			) : null}
			{all.length > 0 && own.size === 0 ? (
				<p className="text-pretty text-muted-foreground">{t("appsOnlyGeneral", by)}</p>
			) : null}
			{all.length > 0 ? (
				<Rows label={t("appsTitle", by)}>
					{all.map((app) => (
						<App app={app} by={by} key={app.id}>
							{app.tools.length > 0 ? rules(tools.filter(({ name }) => app.tools.includes(name))) : null}
						</App>
					))}
				</Rows>
			) : null}
			{general.length > 0 ? (
				<section aria-label={t("appsGeneral")} className="flex flex-col gap-4">
					<div className="flex flex-col gap-0.5">
						<h3 className="text-sm font-medium">{t("appsGeneral")}</h3>
						<p className="text-pretty text-muted-foreground">{t("appsGeneralLine", by)}</p>
					</div>
					{rules(general)}
				</section>
			) : null}
		</>
	);
}

function AppHead({ app: { accounts, host, id, title, tools }, by }: { readonly app: AppBehind; readonly by: string }) {
	const { t } = useMessages(messages);
	const names = accounts?.map(({ name }) => name).filter(Boolean) ?? [];
	const again = accounts?.some((one) => one.again) === true;
	const logo = fileOf(host) ? { service: "added-behind", host } : appLogo(id);
	return (
		<>
			<Item.Media>
				<Tile name={title} service={logo.service} url={logo.host ? `https://${logo.host}/` : ""} />
			</Item.Media>
			<Item.Content className="text-start">
				<Item.Title>{title}</Item.Title>
				{names.length > 0 ? <Item.Description>{names.join(", ")}</Item.Description> : null}
				{again ? <Item.Description className="text-warning">{t("appAgain", by)}</Item.Description> : null}
			</Item.Content>
			<span className="text-muted-foreground">
				{tools.length > 0 ? t("toolCount", tools.length) : t("appGeneral")}
			</span>
		</>
	);
}

function App({
	app,
	by,
	children,
}: {
	readonly app: AppBehind;
	readonly by: string;
	/** Its rules, nothing for one without tools of its own. */
	readonly children: ReactNode;
}) {
	const head = <AppHead app={app} by={by} />;
	if (!children)
		return (
			<li>
				<Item.Root size="small">{head}</Item.Root>
			</li>
		);
	return (
		<Collapsible.Root asChild>
			<li>
				<Collapsible.Trigger asChild>
					<Item.Root asChild className="group" size="small">
						<button type="button">
							{head}
							<ChevronDownIcon
								aria-hidden="true"
								className="size-4 shrink-0 text-muted-foreground group-aria-expanded:rotate-180"
							/>
						</button>
					</Item.Root>
				</Collapsible.Trigger>
				<Collapsible.Content>
					<div className="flex flex-col gap-4 border-t p-3">{children}</div>
				</Collapsible.Content>
			</li>
		</Collapsible.Root>
	);
}
