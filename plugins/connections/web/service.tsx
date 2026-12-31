// One service: its accounts, what agents may do with each, and what happened last.
import type { PersonId } from "@earendil-works/pi-roam/v1";
import { useAction, useHost, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import type { AccountId, Line } from "../activity.ts";
import { type Connection, Mine } from "../contract.ts";
import { CheckIcon, ChevronDownIcon, EllipsisIcon, PlusIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Badge, Button, Card, Collapsible, ErrorLine, Item, Menu } from "../primitives.web.ts";
import { decideTool, offWhenShared, type Rule } from "../rules.ts";
import { builtIn, kindsOf, PROVIDER_TITLES, SAVED_ANSWERS, SERVICES, type ServiceId } from "../services.ts";
import { troubleOf } from "./accounts.ts";
import { Activity } from "./activity.tsx";
import { useWords } from "./drawn.tsx";
import { Back, Confirm, Copy, Fold, Outside, Progress, Rows, Sheet, Tile, Titled, useServiceWords } from "./parts.tsx";
import { PlaceChoice } from "./place-choice.tsx";
import { atPlace, type Edit, type Manage, type Place, settled } from "./places.ts";
import { AddedRules, BuiltInRules } from "./tool-rules.tsx";
import type { Connecting } from "./use-connect.ts";

const SUMS = { allow: "sumAllow", ask: "sumAsk", never: "sumNever" } as const satisfies Record<Rule, string>;
const DONE = { read: "sumRead", draft: "sumDraft", write: "sumWrite", send: "sumSend" } as const;

export function ServicePage({
	accounts,
	activity,
	connecting,
	error,
	landed,
	manage,
	onAnother,
	onBack,
	onClient,
	onSending,
	onSetup,
	onSignIn,
	place,
	places,
	service,
	takeBack,
}: {
	readonly accounts: readonly Connection[];
	readonly activity: readonly Line[] | undefined;
	readonly connecting: Connecting;
	/** Why the last try to reach it again didn't work. */
	readonly error?: string | undefined;
	/** The account a sign-in just brought. */
	readonly landed: AccountId | undefined;
	/** `undefined` where the person may only look. */
	readonly manage: Manage | undefined;
	readonly onAnother: () => void;
	readonly onBack: () => void;
	/** Another client of the provider for all accounts; `there`: Pi has one. */
	readonly onClient: { readonly there: boolean; readonly press: () => void } | undefined;
	/** A new client for one account. */
	readonly onSetup: (one: Connection) => void;
	/** The same, asking to send as well. */
	readonly onSending: (one: Connection) => void;
	readonly onSignIn: (one: Connection) => void;
	/** The place these are shared with, `undefined` for the person's own. */
	readonly place: string | undefined;
	readonly places: readonly Place[] | undefined;
	readonly service: ServiceId;
	readonly takeBack: Edit["takeBack"] | undefined;
}) {
	const { t } = useMessages(messages);
	const words = useServiceWords();
	const known = builtIn(service);
	const { line, title } = words(service, accounts[0]?.added);
	const say = useWords();
	const prompts = accounts.find(({ status }) => status === "connected")?.pack?.prompts ?? [];
	const saved = known ? SAVED_ANSWERS[SERVICES[known].provider] : undefined;
	return (
		<>
			<Back onBack={onBack} />
			<header className="flex items-center gap-4">
				<Tile large name={title} service={service} url={accounts[0]?.added?.url} />
				<div className="flex min-w-0 flex-col">
					<h2 className="text-lg font-medium">{title}</h2>
					<p className="wrap-anywhere text-muted-foreground">{line}</p>
				</div>
			</header>
			<Titled
				end={
					manage && accounts[0]?.added?.signIn !== "none" ? (
						<Button onClick={onAnother} size="small" variant="outline">
							<PlusIcon />
							{t("anotherAccount")}
						</Button>
					) : null
				}
				quiet={place === undefined ? t("onlyYouLine") : t("inPlaceLine", place)}
				title={t(place === undefined ? "yourAccounts" : "sharedAccounts")}
			>
				<ErrorLine text={error} />
				<ul className="flex flex-col gap-3">
					{accounts.map((one) => (
						<AccountRow
							connecting={connecting}
							// Opened anew for the one just connected.
							key={`${one.account} ${one.account === landed}`}
							landed={one.account === landed}
							manage={manage}
							one={one}
							onSending={() => onSending(one)}
							onSetup={() => onSetup(one)}
							onSignIn={() => onSignIn(one)}
							open={one.standard || one.account === landed || accounts.length === 1}
							place={place}
							places={places}
							several={accounts.length > 1}
							takeBack={takeBack}
							title={title}
						/>
					))}
				</ul>
			</Titled>
			{prompts.length > 0 ? (
				<Titled title={t("tryThis")}>
					<Rows>
						{prompts.map((prompt) => (
							<li key={prompt.en}>
								<Item.Root size="small">
									<Item.Content>{say(prompt)}</Item.Content>
									<Item.Actions>
										<Copy value={say(prompt)} />
									</Item.Actions>
								</Item.Root>
							</li>
						))}
					</Rows>
				</Titled>
			) : null}
			{activity ? <Activity accounts={accounts} lines={activity} service={service} /> : null}
			{manage && known && (onClient || saved) ? (
				<Fold title={t("advanced")}>
					<div className="flex flex-col items-start gap-3">
						{onClient ? (
							<Item.Root variant="outline">
								<Item.Content>
									<Item.Title>{t("client", PROVIDER_TITLES[SERVICES[known].provider])}</Item.Title>
									<Item.Description>
										{t(SERVICES[known].provider === "microsoft" ? "clientLineAll" : "clientLine")}
									</Item.Description>
								</Item.Content>
								<Item.Actions>
									<Button onClick={onClient.press} size="small" variant="outline">
										{t(onClient.there ? "replace" : "setUp")}
									</Button>
								</Item.Actions>
							</Item.Root>
						) : null}
						{saved ? (
							<Outside href={saved}>{t("googleAnswers", PROVIDER_TITLES[SERVICES[known].provider])}</Outside>
						) : null}
					</div>
				</Fold>
			) : null}
		</>
	);
}

function useSummary() {
	const { t } = useMessages(messages);
	return ({ rules, service, toolRules, tools }: Connection) => {
		const known = builtIn(service);
		if (known) {
			const parts = kindsOf(known).map((kind) => t(SUMS[rules[kind] ?? "never"], t(DONE[kind])));
			const said = parts.join(", ");
			return said.slice(0, 1).toUpperCase() + said.slice(1);
		}
		const all = tools.map((tool) => decideTool({ [service]: toolRules }, service, tool).rule);
		const count = (rule: Rule) => all.filter((one) => one === rule).length;
		return t("sumTools", all.length, count("allow"), count("never"));
	};
}

function AccountRow({
	connecting,
	landed,
	manage,
	one,
	onSending,
	onSetup,
	onSignIn,
	open,
	place,
	places,
	several,
	takeBack,
	title,
}: {
	readonly connecting: Connecting;
	readonly landed: boolean;
	readonly manage: Manage | undefined;
	readonly one: Connection;
	readonly onSending: () => void;
	readonly onSetup: () => void;
	readonly onSignIn: () => void;
	/** Its rules show from the start. */
	readonly open: boolean;
	readonly place: string | undefined;
	readonly places: readonly Place[] | undefined;
	/** Whether there is another one to tell it from. */
	readonly several: boolean;
	readonly takeBack: Edit["takeBack"] | undefined;
	readonly title: string;
}) {
	const { t } = useMessages(messages);
	const words = useServiceWords();
	const summary = useSummary();
	const me = useMe();
	const action = useAction(manage);
	const [asking, setAsking] = useState<"share" | "back" | "off">();
	const { account, added, by, name, problem, service, standard, status } = one;
	const label = name || title;
	/** Its service doesn't say whose it is: a letter would only be the service's own. */
	const nameless = label.replace(/ \d+$/, "") === title;
	const trouble = troubleOf(one);
	const unclaimed = status === "unclaimed";
	const mine = me?.kind === "person" && me.person === (by as PersonId);
	const known = builtIn(service);
	const { by: provider } = words(service, added);
	const row = useRef<HTMLLIElement>(null);
	useEffect(() => {
		if (landed) row.current?.scrollIntoView({ block: "nearest" });
	}, [landed]);
	return (
		<Card.Root asChild data-connection={label} flush variant="outline">
			<li ref={row}>
				<Collapsible.Root defaultOpen={open}>
					<div className="flex items-center gap-1 pe-2">
						<Collapsible.Trigger asChild>
							<Item.Root asChild className="group min-w-0 flex-1">
								<button type="button">
									<Item.Media>
										{nameless ? (
											<Tile name={title} service={service} url={added?.url} />
										) : (
											<span
												aria-hidden="true"
												className="grid size-8 place-items-center rounded-full bg-muted font-medium text-muted-foreground"
											>
												{([...label][0] ?? "?").toUpperCase()}
											</span>
										)}
									</Item.Media>
									<Item.Content className="text-start">
										<Item.Title className="flex flex-wrap items-center gap-2">
											{label}
											{standard && several ? <Badge>{t("standard")}</Badge> : null}
											{landed && !trouble ? (
												<Badge role="status" tone="positive">
													<CheckIcon /> {t("connected")}
												</Badge>
											) : null}
										</Item.Title>
										{trouble ? (
											<Item.Description className="text-warning">{t(trouble)}</Item.Description>
										) : (
											<Item.Description className="group-aria-expanded:hidden">
												{summary(one)}
											</Item.Description>
										)}
									</Item.Content>
									<ChevronDownIcon
										aria-hidden="true"
										className="size-4 shrink-0 text-muted-foreground group-aria-expanded:rotate-180"
									/>
								</button>
							</Item.Root>
						</Collapsible.Trigger>
						{manage ? (
							<Menu.Root>
								<Menu.Trigger asChild>
									<Button aria-label={t("more", label)} iconOnly size="small" variant="ghost">
										<EllipsisIcon />
									</Button>
								</Menu.Trigger>
								<Menu.Content align="end" data-ui="connections">
									{standard || unclaimed ? null : (
										<Menu.Item
											onSelect={() => void action.run((ctx) => manage.setStandard({ account }, ctx))}
										>
											{t("makeStandard")}
										</Menu.Item>
									)}
									{unclaimed ? null : (
										<Menu.Item
											onSelect={() =>
												added?.signIn === "none"
													? void action.run((ctx) => manage.reconnect({ account }, ctx))
													: onSignIn()
											}
										>
											{t("reconnect")}
										</Menu.Item>
									)}
									{place === undefined ? (
										<Menu.Item onSelect={() => setAsking("share")}>{t("shareWithTeam")}</Menu.Item>
									) : mine && !unclaimed && takeBack ? (
										<Menu.Item onSelect={() => setAsking("back")}>{t("takeBack")}</Menu.Item>
									) : null}
									<Menu.Item onSelect={() => setAsking("off")} variant="danger">
										{t(known ? "disconnect" : "remove")}
									</Menu.Item>
								</Menu.Content>
							</Menu.Root>
						) : null}
					</div>
					<div className="flex flex-col gap-3 px-3 pb-3 empty:hidden">
						<ErrorLine text={action.error} />
						<Progress
							by={provider}
							connecting={connecting}
							is={(wanted) => wanted.account === account}
							onAgain={trouble ? undefined : connecting.problem?.sending ? onSending : onSignIn}
							onSetup={onSetup}
						/>
						{trouble && connecting.now?.account !== account ? (
							<div className="flex flex-wrap items-center justify-between gap-3">
								<p className="min-w-0 flex-1 basis-60 text-pretty text-muted-foreground">
									{unclaimed
										? t("unclaimedLine")
										: status === "failed"
											? problem
												? t("says", provider, problem)
												: t("failed", title)
											: t(added?.signIn === "key" ? "againKey" : "again", provider)}
								</p>
								{manage ? (
									<Button
										disabled={connecting.now !== undefined || action.pending}
										onClick={onSignIn}
										size="small"
									>
										{t(status === "failed" ? "retry" : "signInAgain")}
									</Button>
								) : null}
							</div>
						) : null}
					</div>
					<Collapsible.Content>
						{unclaimed || (!known && status !== "connected" && one.tools.length === 0) ? null : (
							<div className="flex flex-col gap-4 border-t p-3">
								{known ? (
									<BuiltInRules manage={manage} one={one} onSending={onSending} service={known} />
								) : (
									<AddedRules manage={manage} one={one} onSending={onSending} />
								)}
							</div>
						)}
					</Collapsible.Content>
				</Collapsible.Root>
				{asking === "off" && manage ? (
					<Confirm
						act={t(known ? "disconnect" : "remove")}
						onClose={() => setAsking(undefined)}
						onConfirm={(ctx) => manage.disconnect({ account }, ctx)}
						text={t(known ? "disconnectText" : "removeText", label)}
						title={t(known ? "disconnectTitle" : "removeTitle", label)}
					/>
				) : null}
				{asking === "back" && takeBack ? (
					<Confirm
						act={t("takeBack")}
						danger={false}
						onClose={() => setAsking(undefined)}
						onConfirm={(ctx) => takeBack({ account }, ctx)}
						text={t("takeBackText", place ?? "")}
						title={label}
					/>
				) : null}
				{asking === "share" ? (
					<Share label={label} onClose={() => setAsking(undefined)} one={one} places={places} />
				) : null}
			</li>
		</Card.Root>
	);
}

/** The owner's explicit yes to giving an account to everyone in a place. */
function Share({
	label,
	onClose,
	one: { account, rules, service },
	places,
}: {
	readonly label: string;
	readonly onClose: () => void;
	readonly one: Connection;
	readonly places: readonly Place[] | undefined;
}) {
	const { t } = useMessages(messages);
	const host = useHost();
	const open = (places ?? []).filter(({ mayShare }) => mayShare);
	const [chosen, setChosen] = useState<Place>();
	const place = chosen ?? open[0];
	if (!place)
		return (
			<Sheet line={t("noPlaces")} onClose={onClose} title={t("shareTitle", label)}>
				<div className="flex justify-end">
					<Button onClick={onClose} variant="outline">
						{t("ownDone")}
					</Button>
				</div>
			</Sheet>
		);
	return (
		<Confirm
			act={t("shareAct")}
			danger={false}
			onClose={onClose}
			onConfirm={(context) =>
				host.root(async (ctx) => {
					const at = await settled(atPlace(place, t("sharedName")), ctx as never);
					if (at.kind !== "shared") return;
					const { thing, workspace } = at;
					await (await ctx.get(Mine, {})).share({ account, workspace, thing, everyone: true }, ctx);
				}, context)
			}
			text={
				Object.keys(offWhenShared(service, rules)).length > 0
					? `${t("shareText")} ${t("shareStopsSending")}`
					: t("shareText")
			}
			title={t("shareTitle", label)}
		>
			<PlaceChoice chosen={place} onChoose={setChosen} places={open} />
		</Confirm>
	);
}
