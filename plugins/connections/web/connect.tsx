// Connecting one account: who may use it comes first, then the service's own sign-in.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useId, useState } from "react";
import { type Added, type AppHelp, hostOf, type KeyHelp, type SignUpHelp, serverOf } from "../added.ts";
import { LOCALHOST_ADDRESS, RETURN_ADDRESS, sameGoogle } from "../client.ts";
import type { Connection } from "../contract.ts";
import { messages } from "../messages.ts";
import { Button, Checkbox, Field, Input, Item, Radio } from "../primitives.web.ts";
import { builtIn, SERVICES, type ServiceId } from "../services.ts";
import { useWords } from "./drawn.tsx";
import { Back, Copy, Facts, Outside, Progress, Step, StepList, Tile, useServiceWords } from "./parts.tsx";
import { PlaceChoice } from "./place-choice.tsx";
import { type At, atPlace, MINE, type Place } from "./places.ts";
import type { Connecting, Wanted } from "./use-connect.ts";

const ANOTHER = "another";
const looksLikeAddress = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
/** An address of the person's at the same provider that isn't connected to this service yet. */
const otherAddress = (service: ServiceId, mine: readonly Connection[]) => {
	const known = builtIn(service);
	const there = mine.filter((one) => one.service === service);
	return mine.find((one) => {
		const other = builtIn(one.service);
		return (
			known &&
			other &&
			SERVICES[other].provider === SERVICES[known].provider &&
			one.name !== "" &&
			!there.some(({ name }) => sameGoogle(name, one.name))
		);
	})?.name;
};
const NO_APP = { id: "", secret: "" };

export function ConnectPage({
	added,
	another,
	connecting,
	mine,
	onBack,
	onConnect,
	onSetup,
	places,
	service,
	start,
	straight,
}: {
	/** What Pi found out about a service that isn't built in. */
	readonly added: Added | undefined;
	/** The person asked for one more account. */
	readonly another: boolean;
	readonly connecting: Connecting;
	/** The person's own accounts. */
	readonly mine: readonly Connection[];
	readonly onBack: () => void;
	/** In the press itself: the service's page opens with it. */
	readonly onConnect: (wanted: Pick<Wanted, "at" | "account" | "address" | "another" | "client" | "key">) => void;
	readonly onSetup: (at: At, address: string) => void;
	/** Whether a new account at this address goes straight to the sign-in, without a client first. */
	readonly straight: (address: string) => boolean;
	readonly places: readonly Place[] | undefined;
	readonly service: ServiceId;
	/** The place whose accounts it was opened from: shared with it, unless the person says otherwise. */
	readonly start: string | undefined;
}) {
	const { t } = useMessages(messages);
	const words = useServiceWords();
	const onlyReads = connecting.services?.some(({ onlyReads, pack }) => onlyReads && pack === added?.pack);
	const open = (places ?? []).filter(({ mayShare }) => mayShare);
	const is = (wanted: Wanted) => wanted.service === service && (!wanted.again || added !== undefined);
	const failed = connecting.problem && is(connecting.problem) ? connecting.problem : undefined;
	const [shared, setShared] = useState(failed ? failed.at.kind !== "mine" : start !== undefined);
	const [chosen, setChosen] = useState<Place>();
	const [key, setKey] = useState("");
	const [app, setApp] = useState(NO_APP);
	/** The person's word that the address is in their own network. */
	const [near, setNear] = useState(false);
	const { by, title } = words(service, added);
	/** Starts with one that is connected elsewhere: Google Drive is mostly the same account as Gmail. */
	const [address, setAddress] = useState(
		() => (failed ?? connecting.now)?.address ?? otherAddress(service, mine) ?? "",
	);
	const place = chosen ?? open.find(({ workspace }) => workspace === start) ?? open[0];
	const busy = connecting.now !== undefined;
	const signIn = added?.signIn ?? "oauth";
	/** A built-in service says whose account it is. For any other only the person knows whether it is there already. */
	const there =
		added && signIn !== "none"
			? (shared ? (place?.connections ?? []) : mine).filter((one) => one.service === service)
			: [];
	const [picked, setPicked] = useState<string | undefined>(another ? ANOTHER : undefined);
	const known = there.some(({ account }) => account === picked) || picked === ANOTHER;
	const which = known ? picked : (there.find(({ standard }) => standard) ?? there[0])?.account;
	const renewed = there.find(({ account }) => account === which);
	const form = useId();
	const say = useWords();
	const about = connecting.services?.find(
		({ mcp, pack, url }) => pack === added?.pack || (mcp && hostOf(url) === serverOf(added?.url ?? "")),
	);
	const help = about?.app;
	/** One an agent wrote is for this person alone at first: an Admin shares the account later. */
	const written = about?.written === true;
	const at = !shared || written ? MINE : place ? atPlace(place, t("sharedName")) : undefined;
	const id = app.id.trim();
	const secret = app.secret.trim();
	/** An account that is there has its app already. */
	const appGiven = id !== "" ? help?.secret !== "needed" || secret !== "" : renewed !== undefined && secret === "";
	const own = builtIn(service);
	const provider = own && SERVICES[own].provider;
	const builtInOne = own !== undefined;
	const ready =
		at &&
		(!builtInOne || looksLikeAddress(address)) &&
		(added?.near !== true || near) &&
		(signIn !== "key" || key.trim() !== "") &&
		(signIn !== "app" || appGiven);
	const connect = () => {
		if (!at || !ready) return;
		onConnect({
			at,
			...(builtInOne ? { address: address.trim() } : {}),
			...(renewed ? { account: renewed.account } : there.length > 0 ? { another: true } : {}),
			...(signIn === "key" ? { key } : {}),
			...(signIn === "app" && id !== "" ? { client: JSON.stringify({ id, secret }) } : {}),
		});
		setKey("");
		// Not the ID: it is typed once also when something was wrong.
		setApp({ id: app.id, secret: "" });
	};
	return (
		<div className="flex flex-col gap-6">
			<Back
				always
				onBack={() => {
					if (busy) connecting.cancel();
					onBack();
				}}
			/>
			<header className="flex items-center gap-4">
				<Tile large name={title} service={service} url={added?.url} />
				<div className="flex min-w-0 flex-col">
					<h2 className="text-lg font-medium">{t("connectTitle", title)}</h2>
					<p className="text-pretty text-muted-foreground">
						{signIn === "oauth" || signIn === "app"
							? t("connectLine", by)
							: t(signIn === "key" ? "connectKeyLine" : "connectOpenLine", title)}
					</p>
				</div>
			</header>
			{/* What a sign-in shows meanwhile has a form of its own, so it stands after this one. */}
			<form
				className="flex flex-col gap-6"
				id={form}
				onSubmit={(event) => {
					event.preventDefault();
					if (!busy) connect();
				}}
			>
				{added ? <Origin added={added} by={written ? "" : about?.pack} written={written} /> : null}
				{about?.signUp && there.length === 0 ? <SignUp help={about.signUp} title={title} /> : null}
				{about && about.notes.length > 0 ? (
					<ul className="flex list-disc flex-col gap-2 ps-5">
						{about.notes.map((note) => (
							<li key={note.en}>{say(note)}</li>
						))}
					</ul>
				) : null}
				{builtInOne ? (
					<Field.Root>
						<Field.Label>{t("addressAt", by)}</Field.Label>
						<Input
							autoComplete="email"
							disabled={busy}
							onChange={(event) => setAddress(event.currentTarget.value)}
							placeholder={provider === "microsoft" ? "name@outlook.com" : "name@gmail.com"}
							type="email"
							value={address}
						/>
						{service === "entra" ? (
							<Field.Description>{`${t("msWork")} ${t("msAdmin")}`}</Field.Description>
						) : null}
					</Field.Root>
				) : null}
				{added?.near ? (
					<Field.Root orientation="horizontal">
						<Checkbox checked={near} disabled={busy} onCheckedChange={setNear} />
						<div className="flex flex-col gap-0.5">
							<Field.Label>{t("nearTitle", hostOf(added.url))}</Field.Label>
							<Field.Description>{t("nearLine")}</Field.Description>
						</div>
					</Field.Root>
				) : null}
				{written ? (
					<p className="text-pretty text-muted-foreground">{t("onlyMeWritten")}</p>
				) : (
					<Field.Set className="flex flex-col gap-3">
						<Field.Legend>{t("whoMayUse")}</Field.Legend>
						<Radio.Group
							aria-label={t("whoMayUse")}
							className="flex flex-col gap-2"
							disabled={busy}
							onValueChange={(value) => setShared(value === "shared")}
							value={shared ? "shared" : "mine"}
						>
							<Choice line={t("onlyMeLine")} title={t("onlyMe")} value="mine" />
							<Choice
								line={`${t(service === "gmail" || service === "outlook" ? "shareChoiceMail" : "shareChoiceOther")} ${t("whoAnswers")}`}
								title={t("shareChoice")}
								value="shared"
							/>
						</Radio.Group>
						{shared ? (
							place ? (
								<PlaceChoice chosen={place} onChoose={setChosen} places={open} />
							) : (
								<p className="text-muted-foreground">{t("noPlaces")}</p>
							)
						) : null}
					</Field.Set>
				)}
				{there.length > 0 ? (
					<Field.Set className="flex flex-col gap-3">
						<Field.Legend>{t("thereTitle", title)}</Field.Legend>
						<Radio.Group
							aria-label={t("thereTitle", title)}
							className="flex flex-col gap-2"
							disabled={busy}
							onValueChange={setPicked}
							value={which ?? ANOTHER}
						>
							{there.map(({ account, name }) => (
								<Choice key={account} line={t("renewLine")} title={t("renew", name || title)} value={account} />
							))}
							<Choice line={t("addAnotherLine")} title={t("addAnother")} value={ANOTHER} />
						</Radio.Group>
					</Field.Set>
				) : null}
				{signIn === "key" ? (
					<div className="flex flex-col gap-4">
						{about?.key ? <KeySteps help={about.key} title={title} /> : null}
						{onlyReads ? <p>{t("onlyReads", title)}</p> : null}
						<Field.Root>
							<Field.Label>{t("keyLabel")}</Field.Label>
							<Input
								autoComplete="off"
								onChange={(event) => setKey(event.currentTarget.value)}
								type="password"
								value={key}
							/>
							<Field.Description>{t("keyLine", added?.header.name ?? "")}</Field.Description>
						</Field.Root>
					</div>
				) : null}
				{signIn === "app" ? (
					<AppFields app={app} busy={busy} help={help} kept={renewed !== undefined} onApp={setApp} title={title} />
				) : null}
				{added ? <p className="text-pretty text-muted-foreground">{t("trustLine")}</p> : null}
			</form>
			<Progress
				by={by}
				connecting={connecting}
				is={is}
				onSetup={(one) => onSetup(one.at, one.address ?? address.trim())}
			/>
			{busy ? null : (
				<div className="flex justify-end gap-2">
					<Button onClick={onBack} variant="ghost">
						{t("cancel")}
					</Button>
					<Button disabled={!ready} form={form} type="submit">
						{failed
							? t("retry")
							: builtInOne && !straight(address)
								? t("next")
								: signIn === "oauth" || signIn === "app"
									? t("toProvider", by)
									: t("connect")}
					</Button>
				</div>
			)}
		</div>
	);
}

function Part({
	children,
	line,
	title,
}: {
	readonly children?: ReactNode;
	readonly line?: string;
	readonly title: string;
}) {
	return (
		<section aria-label={title} className="flex flex-col items-start gap-3">
			<div className="flex flex-col gap-0.5">
				<h3 className="text-sm font-medium">{title}</h3>
				{line ? <p className="text-pretty text-muted-foreground">{line}</p> : null}
			</div>
			{children}
		</section>
	);
}

/** For a person without an account at the service. */
function SignUp({ help, title }: { readonly help: SignUpHelp; readonly title: string }) {
	const { t } = useMessages(messages);
	const words = useWords();
	return (
		<Part line={words(help.line)} title={t("signUpTitle", title)}>
			<Outside href={help.page} variant="outline">
				{t("signUpOpen", title)}
			</Outside>
		</Part>
	);
}

/** How a person makes a key at the service. */
function KeySteps({ help, title }: { readonly help: KeyHelp; readonly title: string }) {
	const { t } = useMessages(messages);
	const words = useWords();
	return (
		<Part title={t("keyTitle")}>
			<Outside href={help.console} variant="outline">
				{t("keyOpen", title)}
			</Outside>
			<StepList>
				{help.steps.map((step) => (
					<Step key={step.en} title={words(step)} />
				))}
			</StepList>
		</Part>
	);
}

/** The app a person registered at the service: how to, the address to enter there, and what the service gave for it. */
function AppFields({
	app,
	busy,
	help,
	kept,
	onApp,
	title,
}: {
	readonly app: typeof NO_APP;
	readonly busy: boolean;
	readonly help: AppHelp | undefined;
	/** The account has an app already. */
	readonly kept: boolean;
	readonly onApp: (app: typeof NO_APP) => void;
	readonly title: string;
}) {
	const { t } = useMessages(messages);
	const words = useWords();
	const secret = help?.secret ?? "optional";
	const returnTo = help?.localhost ? LOCALHOST_ADDRESS : RETURN_ADDRESS;
	const field = (name: keyof typeof NO_APP, label: string, line?: string) => (
		<Field.Root className="w-full">
			<Field.Label>{label}</Field.Label>
			<Input
				autoComplete="off"
				disabled={busy}
				onChange={(event) => onApp({ ...app, [name]: event.currentTarget.value })}
				type={name === "secret" ? "password" : "text"}
				value={app[name]}
			/>
			{line ? <Field.Description>{line}</Field.Description> : null}
		</Field.Root>
	);
	return (
		<Part line={t("appLine", title)} title={t("appTitle")}>
			{help ? (
				<Outside href={help.console} variant="outline">
					{t("appOpen", title)}
				</Outside>
			) : null}
			<StepList>
				{(help?.steps ?? []).map((step) => (
					<Step key={step.en} title={words(step)} />
				))}
				{help ? null : <Step title={t("appRegister")} />}
			</StepList>
			<div className="flex flex-col gap-0.5">
				<span>{t("appReturn")}</span>
				<span className="text-muted-foreground">{t("appReturnLine")}</span>
				<span className="flex items-center gap-1">
					<code className="wrap-anywhere">{returnTo}</code>
					<Copy value={returnTo} />
				</span>
			</div>
			{field("id", t("appId"), kept ? t("appKept") : undefined)}
			{secret === "none"
				? null
				: field("secret", t(secret === "needed" ? "appSecret" : "appSecretMaybe"), t("appSafe"))}
		</Part>
	);
}

function Choice({ line, title, value }: { readonly line: string; readonly title: string; readonly value: string }) {
	const id = useId();
	return (
		<Item.Root asChild className="cursor-pointer items-start" variant="outline">
			<label htmlFor={id}>
				<Item.Media>
					<Radio.Item id={id} value={value} />
				</Item.Media>
				<Item.Content>
					<Item.Title>{title}</Item.Title>
					<Item.Description>{line}</Item.Description>
				</Item.Content>
			</label>
		</Item.Root>
	);
}

/** All a directory or a server says is text by others: the server's real address stands beside it. */
function Origin({
	added: { from, title, url },
	by,
	written,
}: {
	readonly added: Added;
	/** The pack that brings it. */
	readonly by: string | undefined;
	readonly written: boolean;
}) {
	const { t } = useMessages(messages);
	return (
		<Facts>
			<dt>{t("factName")}</dt>
			<dd>{title}</dd>
			<dt>{t("factServer")}</dt>
			<dd>{hostOf(url) || url}</dd>
			<dt>{t("factFrom")}</dt>
			<dd>
				{written ? t("fromAgent") : by ? t("fromPack", by) : from ? t("fromDirectory", from) : t("fromAddress")}
			</dd>
		</Facts>
	);
}
