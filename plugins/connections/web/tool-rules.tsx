// What agents may do with an account: a rule per kind of action, and for an added service one for what only looks things
// up, one for the rest, and each tool's own.
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useId, useState } from "react";
import type { Connection, ServiceTool } from "../contract.ts";
import { ExternalLinkIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Alert, Button, ErrorLine, Select } from "../primitives.web.ts";
import { decideTool, RULES, type Rule, rulesFor, type WorkingKind } from "../rules.ts";
import { type BuiltInId, kindsOf, PROVIDER_TITLES, SERVICES } from "../services.ts";
import { AppsBehind } from "./apps.tsx";
import { Fold } from "./parts.tsx";
import type { Manage } from "./places.ts";

/** What reading and changing means in each service, and what agents can never do there. */
const DOES = {
	gmail: { read: "doRead", write: "doDraft", cant: "gmailCant" },
	calendar: { read: "doReadEvents", write: "doChangeEvents", cant: "calendarCant" },
	drive: { read: "doReadFiles", write: "doDraft", cant: "driveCant" },
	docs: { read: "doReadDocs", write: "doChangeDocs", cant: "filesCant" },
	sheets: { read: "doReadSheets", write: "doChangeSheets", cant: "filesCant" },
	slides: { read: "doReadSlides", write: "doChangeSlides", cant: "filesCant" },
	tasks: { read: "doReadTasks", write: "doChangeTasks", cant: "tasksCant" },
	contacts: { read: "doReadContacts", write: "doDraft", cant: "contactsCant" },
	chat: { read: "doReadChat", write: "doWriteChat", cant: "chatCant" },
	outlook: { read: "doRead", write: "doDraft", cant: "outlookCant" },
	"outlook-calendar": { read: "doReadEvents", write: "doChangeEvents", cant: "outlookCalendarCant" },
	onedrive: { read: "doReadFiles", write: "doDraft", cant: "driveCant" },
	entra: { read: "doReadPeople", write: "doDraft", cant: "entraCant" },
} as const satisfies Record<BuiltInId, { read: string; write: string; cant: string }>;

export const RULE_TEXT = { allow: "ruleAllow", ask: "ruleAsk", never: "ruleNever" } as const;

/** One action and its choice. `rule` is `undefined` where tools under it differ. */
function RuleRow({
	choices = RULES,
	line,
	name,
	of,
	onPick,
	rule,
}: {
	readonly choices?: readonly Rule[];
	readonly line?: string | undefined;
	readonly name: string;
	readonly of: Manage | undefined;
	readonly onPick: (
		rule: Rule,
		ctx: Parameters<Parameters<ReturnType<typeof useAction>["run"]>[0]>[0],
	) => Promise<unknown>;
	readonly rule: Rule | undefined;
}) {
	const { t } = useMessages(messages);
	const action = useAction(of);
	const id = useId();
	return (
		<li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
			<div className="flex min-w-0 flex-1 basis-40 flex-col gap-0.5">
				<span className="wrap-anywhere">{name}</span>
				{line ? (
					<span className="line-clamp-2 wrap-anywhere text-muted-foreground" id={id}>
						{line}
					</span>
				) : null}
				<ErrorLine text={action.error} />
			</div>
			<Select
				aria-describedby={line ? id : undefined}
				className="w-28 pointer-coarse:min-h-11"
				disabled={!of || action.pending}
				label={name}
				onValueChange={(next) => {
					const picked = choices.find((one) => one === next);
					if (picked !== undefined && picked !== rule) void action.run((ctx) => onPick(picked, ctx));
				}}
				options={choices.map((one) => ({ value: one, label: t(RULE_TEXT[one]) }))}
				placeholder={t("mixed")}
				value={rule ?? ""}
			/>
		</li>
	);
}

/** The service has to allow something first: why, and the way there. */
function Needs({
	act,
	children,
	onCancel,
	onGo,
	title,
}: {
	readonly act: string;
	readonly children: ReactNode;
	readonly onCancel?: (() => void) | undefined;
	readonly onGo: () => void;
	readonly title: string;
}) {
	const { t } = useMessages(messages);
	return (
		<Alert.Root tone="information">
			<Alert.Title>{title}</Alert.Title>
			<Alert.Description>{children}</Alert.Description>
			<Alert.Actions>
				{onCancel ? (
					<Button onClick={onCancel} size="small" variant="ghost">
						{t("cancel")}
					</Button>
				) : null}
				<Button onClick={onGo} size="small">
					{act}
					<ExternalLinkIcon />
				</Button>
			</Alert.Actions>
		</Alert.Root>
	);
}

export function BuiltInRules({
	manage,
	one: { account, rules, sends },
	onSending,
	service,
}: {
	readonly manage: Manage | undefined;
	readonly one: Connection;
	/** Goes to the provider's page for the permission to send. */
	readonly onSending: () => void;
	readonly service: BuiltInId;
}) {
	const { t } = useMessages(messages);
	const [wanted, setWanted] = useState(false);
	const { cant, read, write } = DOES[service];
	const by = PROVIDER_TITLES[SERVICES[service].provider];
	const names = { read, write, draft: "doDraft", send: "doSend" } as const;
	const lines = { write: service === "chat" ? "chatCard" : "changeCard", send: "sendCard" } as const;
	const pick = (kind: WorkingKind) => async (rule: Rule, ctx: Parameters<Manage["setRule"]>[1]) => {
		if (kind === "send") {
			// Nothing is switched on before the person allowed it on the provider's page.
			const first = rule === "ask" && sends !== true;
			setWanted(first);
			if (first) return;
		}
		await manage?.setRule({ account, kind, rule }, ctx);
	};
	const on = rules.send === "ask";
	return (
		<>
			<ul className="-my-2 divide-y">
				{kindsOf(service).map((kind) => (
					<RuleRow
						choices={rulesFor(kind)}
						key={kind}
						line={kind === "send" || kind === "write" ? t(lines[kind]) : undefined}
						name={t(names[kind])}
						of={manage}
						onPick={pick(kind)}
						rule={rules[kind] ?? "never"}
					/>
				))}
			</ul>
			{manage && sends !== true && kindsOf(service).includes("send") && (wanted || on) ? (
				<Needs
					act={t("sendAllow", by)}
					onCancel={on ? undefined : () => setWanted(false)}
					onGo={() => {
						setWanted(false);
						onSending();
					}}
					title={t("sendTitle", by)}
				>
					{on ? <p>{t("sendMissing", by)}</p> : null}
					<p>{t("sendWhy", by)}</p>
				</Needs>
			) : null}
			<p className="text-pretty text-muted-foreground">
				{t("never")}: {t(cant)}
			</p>
		</>
	);
}

export function AddedRules({
	manage,
	one,
	onSending,
}: {
	readonly manage: Manage | undefined;
	readonly one: Connection;
	/** Goes to the service's page for the permission to send. */
	readonly onSending: () => void;
}) {
	const [wanted, setWanted] = useState(false);
	const { t } = useMessages(messages);
	const { account, added, apps, service, toolRules, tools } = one;
	const shown = tools.filter(({ group }) => group !== "delete");
	if (tools.length === 0) return <p className="text-pretty text-muted-foreground">{t("noTools")}</p>;
	const decided = (tool: ServiceTool) => decideTool({ [service]: toolRules }, service, tool);
	const row = (name: string, line: string | undefined, about: readonly ServiceTool[]) => {
		const [only, ...more] = [...new Set(about.map((tool) => decided(tool).rule))];
		return (
			<RuleRow
				choices={RULES.filter((rule) => rule !== "allow" || about.every(({ reads }) => reads))}
				key={name}
				line={line}
				name={name}
				of={manage}
				onPick={async (rule, ctx) => {
					// Sending is a permission of its own there: first the person gives it on the service's page.
					const first = one.sends === false && rule === "ask" && about.some(({ group }) => group === "send");
					setWanted(first);
					if (first) return;
					await manage?.setToolRule({ account, tools: about.map((tool) => tool.name), rule }, ctx);
				}}
				rule={more.length > 0 ? undefined : only}
			/>
		);
	};
	/** What only looks things up, the rest, what goes out, and each of them. */
	const groups = (some: readonly ServiceTool[]) => {
		const reading = some.filter(({ reads }) => reads);
		const sending = some.filter(({ group }) => group === "send");
		const others = some.filter(({ group, reads }) => !reads && group !== "send");
		return (
			<>
				<ul className="-my-2 divide-y">
					{reading.length > 0 ? row(t("doLook"), t("toolCount", reading.length), reading) : null}
					{others.length > 0 ? row(t("doOther"), t("toolCount", others.length), others) : null}
					{sending.length > 0 ? row(t("doPublish"), t("publishLine"), sending) : null}
				</ul>
				<Fold title={t("eachTool")}>
					<ul className="-my-2 divide-y">
						{some.map((tool) =>
							row(
								tool.name,
								decided(tool).by === "changed" ? t("toolChanged") : tool.description.slice(0, 140),
								[tool],
							),
						)}
					</ul>
				</Fold>
			</>
		);
	};
	return (
		<>
			{apps ? (
				<AppsBehind
					apps={apps}
					asks={toolRules.call?.rule !== "never"}
					by={added?.title ?? ""}
					manage={manage}
					onRefresh={async (ctx) => manage?.reconnect({ account }, ctx)}
					rules={groups}
					tools={shown}
				/>
			) : (
				groups(shown)
			)}
			{manage && wanted && one.sends === false ? (
				<Needs
					act={t("toProvider", added?.title ?? "")}
					onCancel={() => setWanted(false)}
					onGo={() => {
						setWanted(false);
						onSending();
					}}
					title={t("publishTitle", added?.title ?? "")}
				>
					{t("publishWhy")}
				</Needs>
			) : null}
			{shown.some(({ reads }) => reads) ? (
				<p className="text-pretty text-muted-foreground">{t(added?.pack ? "piReads" : "itsWord")}</p>
			) : null}
		</>
	);
}
