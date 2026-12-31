// What stands beside the list: a service's accounts, connecting one, or what could be added.
import { type Owned, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useState } from "react";
import type { AccountId, Line } from "../activity.ts";
import { type Added, FEATURED } from "../added.ts";
import { hasClient } from "../client.ts";
import type { Connection } from "../contract.ts";
import { messages } from "../messages.ts";
import { ErrorLine, Loading } from "../primitives.web.ts";
import { builtIn, type ProviderId, SERVICES, type ServiceId } from "../services.ts";
import { AddPage, foundOf, KeySheet, lookAtPack, useLook } from "./add.tsx";
import type { Through } from "./apps.tsx";
import { ConnectPage } from "./connect.tsx";
import { MicrosoftSetup } from "./microsoft-setup.tsx";
import { Back } from "./parts.tsx";
import type { At, Edit, Manage, Place } from "./places.ts";
import { OVERVIEW, type Page } from "./route.ts";
import { ServicePage } from "./service.tsx";
import { Setup } from "./setup.tsx";
import type { Connecting, Wanted } from "./use-connect.ts";

/** Whose accounts: the person's own, or those of a place. */
export interface Whose {
	readonly activity: readonly Line[] | undefined;
	readonly at: At;
	readonly clients: readonly ProviderId[];
	readonly connections: readonly Connection[];
	/** `undefined` where the person may only look. */
	readonly manage: (Manage & Owned) | undefined;
	/** The place's name, left out for the person's own. */
	readonly place?: string;
	readonly takeBack?: Edit["takeBack"] | undefined;
}

export function Detail({
	connecting,
	go,
	landed,
	page,
	places,
	replace,
	whose: { activity, at, clients, connections, manage, place, takeBack },
}: {
	readonly connecting: Connecting;
	readonly go: (page: Page) => void;
	/** The account a sign-in just brought. */
	readonly landed: AccountId | undefined;
	readonly page: Page;
	readonly places: readonly Place[] | undefined;
	readonly replace: (page: Page) => void;
	readonly whose: Whose;
}) {
	const { t } = useMessages(messages);
	const retry = useAction(manage);
	const [offer, setOffer] = useState<Added>();
	const [setup, setSetup] = useState<Wanted & { readonly everyone?: boolean }>();
	const [keyFor, setKeyFor] = useState<Wanted & { readonly added: Added }>();
	const { mine, services } = connecting;
	const shared = at.kind === "shared" ? { shared: { workspace: at.workspace, thing: at.thing } } : {};
	const starting = page.kind === "start" ? page.name : undefined;
	const looking = useLook(manage, (added) => {
		setOffer(added);
		(starting === undefined ? go : replace)({ kind: "connect", service: added.service });
	});
	const begin = useEffectEvent(() => {
		if (starting === undefined || !manage || services.length === 0) return;
		const known = builtIn(starting);
		if (known) return replace({ kind: "connect", service: known });
		const one = services.find(({ pack }) => pack === starting);
		if (one?.url) return lookAtPack(looking, one);
		if (one) return replace({ kind: "add", words: one.title, pack: one.pack });
		const own = FEATURED.find(({ name }) => name === starting);
		if (own) looking.look(own.url, { found: foundOf(own) });
		else replace(OVERVIEW);
	});
	// biome-ignore lint/correctness/useExhaustiveDependencies: once for each service, as soon as Pi has the list.
	useEffect(() => void begin(), [starting, manage === undefined, services.length === 0]);
	const addedOf = (service: ServiceId) =>
		connections.find((one) => one.service === service)?.added ??
		(offer?.service === service ? offer : undefined) ??
		[connecting.now, connecting.problem].find((one) => one?.service === service)?.added ??
		mine.find((one) => one.service === service)?.added;
	const addressIn = ({ account, address }: Wanted) =>
		connections.find((one) => one.account === account)?.name || address || "";
	/** Whether Pi has a client a new account can sign in with. */
	const straight = (service: ServiceId) => (address: string) => {
		const known = builtIn(service);
		if (!known) return true;
		const { provider } = SERVICES[known];
		const keys = connecting.keys.filter((one) => one.provider === provider).map((one) => one.address);
		return hasClient(provider, address, keys, clients.includes(provider));
	};
	/** In the press itself. The provider's client comes first: Google's once per account, Microsoft's once. */
	const connect = (wanted: Wanted) => {
		const known = builtIn(wanted.service);
		const again = connections.find((one) => one.account === wanted.account);
		const goes = again
			? again.ownKey === true || (known !== undefined && clients.includes(SERVICES[known].provider))
			: straight(wanted.service)(wanted.address ?? "");
		if (known && !goes) setSetup(wanted);
		else connecting.start(wanted);
	};
	const signIn = ({ account, added, service, status }: Connection) => {
		// Whoever it was gets it back among their own accounts.
		if (status === "unclaimed" && builtIn(service)) return go({ kind: "connect", service });
		if (status === "failed" || added?.signIn === "none")
			return void (manage && retry.run((ctx) => manage.reconnect({ account }, ctx)));
		if (added?.signIn === "key") return setKeyFor({ at, service, account, added });
		// The app itself is wrong: that page takes another one.
		if (added?.signIn === "app" && connecting.problem?.why === "wrongApp")
			return go({ kind: "connect", service, ...shared });
		connect({ at, service, account });
	};
	const back = () => go(OVERVIEW);
	const shown = () => {
		if (page.kind === "start")
			return (
				<>
					<Back always onBack={back} />
					{looking.failed ? (
						<ErrorLine text={t(looking.failed.why)} />
					) : (
						<Loading aria-live="polite">{t("connecting")}</Loading>
					)}
				</>
			);
		if (page.kind === "connect" && manage && (builtIn(page.service) || addedOf(page.service))) {
			const { service } = page;
			const added = addedOf(service);
			return (
				<ConnectPage
					added={added}
					another={page.another === true}
					connecting={connecting}
					key={service}
					mine={mine}
					onBack={() =>
						go(
							connections.some((one) => one.service === service)
								? { kind: "service", service, ...shared }
								: OVERVIEW,
						)
					}
					onConnect={(wanted) => connect({ ...wanted, service, ...(added ? { added } : {}) })}
					onSetup={(to, address) => setSetup({ at: to, service, address })}
					places={places}
					service={service}
					start={at.kind === "shared" ? at.workspace : undefined}
					straight={straight(service)}
				/>
			);
		}
		const accounts = page.kind === "service" ? connections.filter((one) => one.service === page.service) : [];
		if (page.kind === "service" && accounts.length > 0) {
			const { service } = page;
			const known = builtIn(service);
			const main = accounts.find(({ standard }) => standard);
			return (
				<ServicePage
					accounts={accounts}
					activity={activity}
					connecting={connecting}
					error={retry.error}
					key={service}
					landed={landed}
					manage={manage}
					onAnother={() =>
						go({ kind: "connect", service, ...(known ? {} : { another: true as const }), ...shared })
					}
					onBack={back}
					onClient={
						known && main
							? {
									there: clients.includes(SERVICES[known].provider),
									press: () => setSetup({ at, service, account: main.account, everyone: true }),
								}
							: undefined
					}
					onSending={({ account }) => connect({ at, service, account, sending: true })}
					onSetup={({ account }) => setSetup({ at, service, account })}
					onSignIn={signIn}
					place={place}
					places={places}
					service={service}
					takeBack={takeBack}
				/>
			);
		}
		// Only one's own accounts are added to from here: connecting one asks whom it is for.
		if (place !== undefined || !manage) return <Back always onBack={back} />;
		const through: readonly Through[] = [
			...connections.map((connection) => ({ connection })),
			...(places ?? []).flatMap(({ connections: there, thing, workspace }) =>
				thing ? there.map((connection) => ({ connection, shared: { workspace, thing } })) : [],
			),
		].filter(({ connection }) => connection.apps !== undefined);
		const { pack, words = "" } = page.kind === "add" ? page : {};
		return (
			<AddPage
				autoFocus={page.kind === "add"}
				connections={connections}
				key={`${words} ${pack ?? ""}`}
				looking={looking}
				manage={manage}
				onBack={back}
				onConnect={(service) => go({ kind: "connect", service })}
				open={pack}
				services={services}
				through={through}
				words={words}
			/>
		);
	};
	const provider = setup && builtIn(setup.service);
	return (
		<>
			{shown()}
			{setup && provider && SERVICES[provider].provider === "microsoft" ? (
				<MicrosoftSetup
					onClose={() => setSetup(undefined)}
					onReady={(client) => connecting.start({ ...setup, client, everyone: true })}
				/>
			) : setup && provider ? (
				<Setup
					address={addressIn(setup)}
					everyone={setup.everyone === true}
					onClose={() => setSetup(undefined)}
					onKept={
						setup.account === undefined && clients.includes(SERVICES[provider].provider)
							? () => connecting.start(setup)
							: undefined
					}
					onReady={(client, everyone) => connecting.start({ ...setup, client, everyone })}
				/>
			) : null}
			{keyFor ? (
				<KeySheet
					header={keyFor.added.header.name}
					onClose={() => setKeyFor(undefined)}
					onKey={(key) => {
						const { added: _known, ...wanted } = keyFor;
						connecting.start({ ...wanted, key });
					}}
					title={keyFor.added.title}
				/>
			) : null}
		</>
	);
}
