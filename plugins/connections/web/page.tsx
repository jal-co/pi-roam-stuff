// The page: what is connected in a list, and beside it the one opened, or what could be added. A narrow page shows one of
// the two at a time.
import { type ThingViewProps, useHeld, useMessages, useWatch } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import type { AccountId } from "../activity.ts";
import { cn } from "../cn.ts";
import { ConnectionsKind, Mine, type PersonalKind, type SignInNow } from "../contract.ts";
import { messages } from "../messages.ts";
import { ErrorLine, Loading } from "../primitives.web.ts";
import type { ServiceId } from "../services.ts";
import { Detail, type Whose } from "./detail.tsx";
import { ConnectionsList } from "./list.tsx";
import { Back } from "./parts.tsx";
import { MINE, usePlaces } from "./places.ts";
import { OVERVIEW, type Page, type Shared } from "./route.ts";
import { type Connecting, useConnect } from "./use-connect.ts";

const sharedOf = ({ thing, workspace }: SignInNow): { shared?: Shared } =>
	thing && workspace ? { shared: { thing, workspace } } : {};

export function ConnectionsPage({ route }: ThingViewProps<typeof PersonalKind, readonly [], Page>) {
	return <Connections go={route.go} page={route.value} replace={route.replace} />;
}

export function Connections({
	go,
	page,
	replace,
}: {
	/** To another page, a step back away. */
	readonly go: (page: Page) => void;
	readonly page: Page;
	/** The same without a step. */
	readonly replace: (page: Page) => void;
}) {
	const { t } = useMessages(messages);
	const hold = useHeld(Mine, {}, ["connections"]);
	const places = usePlaces();
	const [landed, setLanded] = useState<AccountId>();
	const connecting = useConnect({
		onBack: (one) => replace({ kind: one.again ? "service" : "connect", service: one.service, ...sharedOf(one) }),
		onDone: (one) => {
			setLanded(one.account);
			replace({ kind: "service", service: one.service, ...sharedOf(one) });
		},
	});
	const own = hold.kind === "ready" ? hold.held.data.connections : undefined;
	const shared = page.kind === "service" || page.kind === "connect" ? page.shared : undefined;
	const first = page.kind === "overview";
	const nothing =
		hold.kind === "loading" ? (
			<Loading>{t("pageLoading")}</Loading>
		) : hold.kind === "failed" ? (
			<ErrorLine text={hold.error} />
		) : hold.kind === "unavailable" ? (
			<p className="text-muted-foreground">{t("pageUnavailable")}</p>
		) : null;
	const detail = { connecting, go, landed, page, places, replace };
	return (
		<div data-connections-page="" data-ui="connections" style={{ display: "contents" }}>
			<div className="@container flex min-h-0 min-w-0 flex-1 bg-background font-sans text-sm text-foreground">
				<nav
					aria-label={t("pageTitle")}
					className={cn(
						"min-h-0 w-full shrink-0 overflow-y-auto overscroll-contain @2xl:w-64 @2xl:border-e @4xl:w-72",
						!first && "hidden @2xl:block",
					)}
				>
					<ConnectionsList
						connecting={connecting}
						connections={own}
						nothing={nothing}
						page={page}
						places={places}
					/>
				</nav>
				<div
					className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain", first && "hidden @2xl:block")}
				>
					<div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pt-6 pb-12 @2xl:px-6">
						{own === undefined ? (
							nothing
						) : shared ? (
							<OfPlace {...detail} key={shared.thing} shared={shared} />
						) : (
							<Own {...detail} />
						)}
					</div>
				</div>
			</div>
		</div>
	);
}

interface Around {
	readonly connecting: Connecting;
	readonly go: (page: Page) => void;
	readonly landed: AccountId | undefined;
	readonly page: Page;
	readonly places: ReturnType<typeof usePlaces>;
	readonly replace: (page: Page) => void;
}

function Own(around: Around) {
	const hold = useHeld(Mine, {}, ["connections", "clients", "activity"]);
	if (hold.kind !== "ready") return null;
	const { data, plain } = hold.held;
	return <Detail {...around} whose={{ ...data, at: MINE, manage: plain }} />;
}

/** The accounts a place shares, as far as this person may see and change them. */
function OfPlace({ shared, ...around }: Around & { readonly shared: Shared }): ReactNode {
	const { t } = useMessages(messages);
	const { page, places, replace } = around;
	const { thing, workspace } = shared;
	const hold = useHeld(ConnectionsKind.contract, { workspace, thing }, []);
	const can = hold.kind === "ready" ? hold.held.can : undefined;
	const connections = useWatch(can?.read?.connections);
	const edit = can?.edit;
	const clients = useWatch(edit?.clients);
	const activity = useWatch(edit?.activity);
	const service = page.kind === "service" ? page.service : undefined;
	const there = connections?.some((one) => one.service === service);
	/** Whether its accounts were here: one just connected can come after its page. */
	const had = useRef<ServiceId>(undefined);
	const back = useEffectEvent(() => replace(OVERVIEW));
	useEffect(() => {
		if (there) had.current = service;
		else if (service !== undefined && had.current === service) back();
	}, [service, there]);
	if (hold.kind === "failed" || hold.kind === "unavailable")
		return (
			<>
				<Back onBack={() => replace(OVERVIEW)} />
				<ErrorLine text={hold.kind === "failed" ? hold.error : t("pageUnavailable")} />
			</>
		);
	if (!connections || (edit && !clients)) return <Loading>{t("pageLoading")}</Loading>;
	const whose: Whose = {
		activity,
		at: { kind: "shared", workspace, thing },
		clients: clients ?? [],
		connections,
		manage: edit,
		place: places?.find((one) => one.thing === thing)?.name ?? "",
		takeBack: edit?.takeBack,
	};
	return <Detail {...around} whose={whose} />;
}
