// What every page here is made of: a titled part, a service's tile and words, the way back, and what opens over it.
import type { Context } from "@earendil-works/pi-roam/v1";
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useEffect, useId, useState } from "react";
import { type Added, FEATURED, hostOf } from "../added.ts";
import { cn } from "../cn.ts";
import { ArrowLeftIcon, CheckIcon, ChevronDownIcon, CopyIcon, ExternalLinkIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import {
	Alert,
	Button,
	type ButtonProps,
	Card,
	Collapsible,
	Dialog,
	ErrorLine,
	Field,
	Input,
	Loading,
	Spinner,
} from "../primitives.web.ts";
import type { SignInProblemKey } from "../problems.ts";
import { type BuiltInId, builtIn, PROVIDER_TITLES, SERVICES, type ServiceId } from "../services.ts";
import { Logo } from "./logos.tsx";
import styles from "./styles.module.css";
import type { Connecting, Wanted } from "./use-connect.ts";

const LINES = {
	gmail: "gmailLine",
	calendar: "calendarLine",
	drive: "driveLine",
	docs: "docsLine",
	sheets: "sheetsLine",
	slides: "slidesLine",
	tasks: "tasksLine",
	contacts: "contactsLine",
	chat: "chatLine",
	outlook: "outlookLine",
	"outlook-calendar": "outlookCalendarLine",
	onedrive: "onedriveLine",
	entra: "entraLine",
} as const satisfies Record<BuiltInId, string>;
const FEATURED_LINES = {
	Linear: "linearLine",
	Notion: "notionLine",
	GitLab: "gitlabLine",
	Canva: "canvaLine",
	monday: "mondayLine",
	Atlassian: "atlassianLine",
	ClickUp: "clickupLine",
	Todoist: "todoistLine",
	Airtable: "airtableLine",
	Calendly: "calendlyLine",
	Fireflies: "firefliesLine",
	Stripe: "stripeLine",
	Mollie: "mollieLine",
	Webflow: "webflowLine",
	Brevo: "brevoLine",
	Trello: "trelloLine",
	Typeform: "typeformLine",
	Miro: "miroLine",
	Attio: "attioLine",
	Granola: "granolaLine",
} as const;

/** How a service is called, who signs people in, and its one line. */
export function useServiceWords() {
	const { t } = useMessages(messages);
	return (service: ServiceId, added?: Added) => {
		const known = builtIn(service);
		if (known) {
			const { provider, title } = SERVICES[known];
			return { title, by: PROVIDER_TITLES[provider], line: t(LINES[known]) };
		}
		const title = added?.title ?? "";
		const own = FEATURED.find(({ url }) => url === added?.url);
		return { title, by: title, line: own ? t(featuredLine(own.name)) : hostOf(added?.url ?? "") };
	};
}
export const featuredLine = (name: (typeof FEATURED)[number]["name"]) => FEATURED_LINES[name];

/** A service's logo, or its first letter: nobody's picture is loaded. */
export function Tile({
	large = false,
	name,
	service,
	url = "",
}: {
	readonly large?: boolean;
	readonly name: string;
	readonly service: ServiceId;
	/** An added service's server: its logo goes by that, not by its name. */
	readonly url?: string | undefined;
}) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				styles.tile,
				"grid shrink-0 place-items-center border font-medium text-muted-foreground",
				large ? "size-12 rounded-xl text-lg" : "size-8 rounded-lg",
			)}
			data-large={large ? "" : undefined}
		>
			<Logo host={hostOf(url)} otherwise={([...name.trim()][0] ?? "?").toUpperCase()} service={service} />
		</span>
	);
}

/** A heading, a quiet line under it, and something at its end. */
export function Titled({
	children,
	end,
	quiet,
	title,
}: {
	readonly children: ReactNode;
	readonly end?: ReactNode;
	readonly quiet?: string | undefined;
	readonly title: string;
}) {
	return (
		<section aria-label={title} className="flex min-w-0 flex-col gap-3">
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<div className="flex min-w-0 flex-col gap-0.5">
					<h2 className="text-sm font-medium">{title}</h2>
					{quiet ? <p className="text-pretty text-muted-foreground">{quiet}</p> : null}
				</div>
				{end}
			</div>
			{children}
		</section>
	);
}

/** Rows with a line between them, in one box. */
export function Rows({ children, label }: { readonly children: ReactNode; readonly label?: string }) {
	return (
		<Card.Root asChild flush variant="outline">
			<ul aria-label={label} className="divide-y">
				{children}
			</ul>
		</Card.Root>
	);
}

/** To the page before. Beside the list only where there is one: `always` for a step inside a page. */
export function Back({ always = false, onBack }: { readonly always?: boolean; readonly onBack: () => void }) {
	const { t } = useMessages(messages);
	return (
		<div className={cn("-ms-2 -mb-4", !always && "@2xl:hidden")}>
			<Button onClick={onBack} size="small" variant="ghost">
				<ArrowLeftIcon />
				{t("back")}
			</Button>
		</div>
	);
}

/** A button whose press is under way. */
export function Pending({ children, disabled, pending, ...props }: ButtonProps & { readonly pending: boolean }) {
	return (
		<Button {...props} disabled={disabled || pending}>
			{pending ? <Spinner /> : null}
			{children}
		</Button>
	);
}

/** To a page of the service's, in a window of its own. */
export function Outside({
	children,
	href,
	variant = "link",
}: {
	readonly children: ReactNode;
	readonly href: string;
	readonly variant?: "link" | "outline";
}) {
	return (
		<Button asChild size="small" variant={variant}>
			<a href={href} rel="noopener noreferrer" target="_blank">
				{children}
				<ExternalLinkIcon />
			</a>
		</Button>
	);
}

const COPIED_MS = 1500;
export function Copy({ value }: { readonly value: string }) {
	const { t } = useMessages(messages);
	const [copied, setCopied] = useState(false);
	useEffect(() => {
		if (!copied) return;
		const timer = setTimeout(() => setCopied(false), COPIED_MS);
		return () => clearTimeout(timer);
	}, [copied]);
	const label = t(copied ? "copied" : "copy");
	return (
		<Button
			aria-label={label}
			iconOnly
			onClick={() => void navigator.clipboard.writeText(value).then(() => setCopied(true))}
			size="small"
			title={label}
			variant="ghost"
		>
			{copied ? <CheckIcon /> : <CopyIcon />}
		</Button>
	);
}

/** Something to fill in over the page. */
export function Sheet({
	children,
	line,
	onClose,
	title,
}: {
	readonly children: ReactNode;
	readonly line?: string;
	readonly onClose: () => void;
	readonly title: string;
}) {
	const { t } = useMessages(messages);
	return (
		<Dialog.Root onClose={onClose}>
			<Dialog.Content closeLabel={t("ownDone")} data-ui="connections">
				<Dialog.Header>
					<Dialog.Title>{title}</Dialog.Title>
					{line ? <Dialog.Description>{line}</Dialog.Description> : null}
				</Dialog.Header>
				<Dialog.Body>{children}</Dialog.Body>
			</Dialog.Content>
		</Dialog.Root>
	);
}

/** Something few need, a press away. */
export function Fold({ children, title }: { readonly children: ReactNode; readonly title: string }) {
	return (
		<Collapsible.Root className="flex flex-col items-start gap-3">
			<Collapsible.Trigger asChild>
				<Button className="group -ms-2" size="small" variant="ghost">
					{title}
					<ChevronDownIcon className="group-aria-expanded:rotate-180" />
				</Button>
			</Collapsible.Trigger>
			<Collapsible.Content className="w-full min-w-0">{children}</Collapsible.Content>
		</Collapsible.Root>
	);
}

/** Names and what they stand for, as `dt` and `dd`. */
export function Facts({ children }: { readonly children: ReactNode }) {
	return (
		<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 [&_dd]:m-0 [&_dd]:wrap-anywhere [&_dt]:text-muted-foreground">
			{children}
		</dl>
	);
}

/** Something to know, in the chat. */
export function Note({
	act,
	children,
	onAct,
	title,
	tone,
}: {
	readonly act?: string;
	readonly children?: ReactNode;
	readonly onAct?: () => void;
	readonly title: string;
	readonly tone: "information" | "warning";
}) {
	return (
		<div data-ui="connections">
			<Alert.Root tone={tone}>
				<Alert.Title>{title}</Alert.Title>
				{children ? <Alert.Description>{children}</Alert.Description> : null}
				{act ? (
					<Alert.Actions>
						<Button onClick={onAct} size="small" variant="outline">
							{act}
						</Button>
					</Alert.Actions>
				) : null}
			</Alert.Root>
		</div>
	);
}

/** What to do at a service's own page, in order. */
export function StepList({ children }: { readonly children: ReactNode }) {
	return <ol className="flex flex-col gap-5 [counter-reset:step]">{children}</ol>;
}
export function Step({
	children,
	line,
	title,
}: {
	readonly children?: ReactNode;
	readonly line?: ReactNode;
	readonly title: ReactNode;
}) {
	return (
		<li className="relative flex flex-col items-start gap-2 ps-9 [counter-increment:step] before:absolute before:start-0 before:top-0 before:grid before:size-6 before:-translate-y-0.5 before:place-items-center before:rounded-full before:bg-muted before:text-xs before:content-[counter(step)]">
			<div className="flex w-full min-w-0 flex-col gap-0.5 wrap-anywhere">
				<span className="text-pretty">{title}</span>
				{line ? <span className="text-pretty text-muted-foreground">{line}</span> : null}
			</div>
			{children}
		</li>
	);
}

/** Asks once more before `onConfirm`, and stays while it doesn't work. */
export function Confirm({
	act,
	children,
	danger = true,
	onClose,
	onConfirm,
	text,
	title,
}: {
	readonly act: string;
	readonly children?: ReactNode;
	readonly danger?: boolean;
	readonly onClose: () => void;
	readonly onConfirm: (ctx: Context) => Promise<unknown>;
	readonly text: string;
	readonly title: string;
}) {
	const { t } = useMessages(messages);
	const action = useAction();
	const confirm = async () => {
		const result = await action.run(onConfirm);
		if (result.kind === "done") onClose();
	};
	return (
		<Dialog.Root busy={action.pending} onClose={onClose}>
			<Dialog.Content data-ui="connections">
				<Dialog.Header>
					<Dialog.Title>{title}</Dialog.Title>
					<Dialog.Description>{text}</Dialog.Description>
				</Dialog.Header>
				{children || action.error ? (
					<Dialog.Body className="flex flex-col gap-3">
						{children}
						<ErrorLine text={action.error} />
					</Dialog.Body>
				) : null}
				<Dialog.Footer>
					<Button disabled={action.pending} onClick={onClose} variant="ghost">
						{t("cancel")}
					</Button>
					<Pending onClick={() => void confirm()} pending={action.pending} variant={danger ? "danger" : "primary"}>
						{act}
					</Pending>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	);
}

/** Problems another client solves. */
export const CLIENT_PROBLEMS: ReadonlySet<SignInProblemKey> = new Set([
	"wrongClient",
	"notAClient",
	"wrongType",
	"wrongAppId",
	"notAnAppId",
]);

/** While a sign-in is out: the way back to the provider's page. When it didn't work: why. */
export function Progress({
	by,
	connecting,
	is,
	onAgain,
	onSetup,
}: {
	readonly by: string;
	readonly connecting: Connecting;
	/** Whether a sign-in is the one shown here. */
	readonly is: (wanted: Wanted) => boolean;
	/** Left out where another button here does it. */
	readonly onAgain?: (() => void) | undefined;
	/** To a client of the provider for this sign-in. */
	readonly onSetup: (wanted: Wanted) => void;
}) {
	const { t } = useMessages(messages);
	const { now, problem } = connecting;
	if (now && is(now))
		return (
			<Waiting
				by={by}
				connecting={connecting}
				onSetup={builtIn(now.service) ? () => onSetup(now) : undefined}
				url={now.url}
			/>
		);
	if (!problem || !is(problem)) return null;
	return (
		<div className="flex flex-wrap items-center gap-3">
			<ErrorLine text={t(problem.why)} />
			{CLIENT_PROBLEMS.has(problem.why) ? (
				<Button size="small" variant="outline" onClick={() => onSetup(problem)}>
					{t(problem.why === "wrongAppId" || problem.why === "notAnAppId" ? "newAppId" : "newFile")}
				</Button>
			) : onAgain ? (
				<Button size="small" variant="outline" onClick={onAgain}>
					{t("retry")}
				</Button>
			) : null}
		</div>
	);
}

/** While the person is on the provider's page: the way back there, and a way out when that page can't come back. */
function Waiting({
	by,
	connecting,
	onSetup,
	url,
}: {
	readonly by: string;
	readonly connecting: Connecting;
	/** For a page that refuses the client: it never comes back to Pi, so nobody else can tell. */
	readonly onSetup: (() => void) | undefined;
	readonly url: string | undefined;
}) {
	const { t } = useMessages(messages);
	const [pasting, setPasting] = useState(false);
	const [address, setAddress] = useState("");
	const id = useId();
	return (
		<Card.Root size="small" variant="quiet">
			<div aria-live="polite" className="flex flex-wrap items-center justify-between gap-2">
				<Loading>{url ? t("waiting", by) : t("connecting")}</Loading>
				{url ? <Outside href={url}>{t("openAgain")}</Outside> : null}
			</div>
			{pasting ? (
				<form
					className="flex items-end gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						connecting.paste(address);
					}}
				>
					<Field.Root className="flex-1">
						<Field.Label htmlFor={id}>{t("pasteLabel")}</Field.Label>
						<Input
							autoComplete="off"
							autoFocus
							id={id}
							onChange={(event) => setAddress(event.currentTarget.value)}
							value={address}
						/>
					</Field.Root>
					<Button disabled={address.trim() === ""} type="submit" variant="outline">
						{t("pasteSend")}
					</Button>
				</form>
			) : null}
			<div className="flex flex-wrap items-center gap-2">
				<Button onClick={connecting.cancel} size="small" variant="outline">
					{t("cancel")}
				</Button>
				{url && !pasting ? (
					<Button onClick={() => setPasting(true)} size="small" variant="ghost">
						{t("noReturn")}
					</Button>
				) : null}
				{url && onSetup ? (
					<Button onClick={onSetup} size="small" variant="ghost">
						{t("refusedThere", by)}
					</Button>
				) : null}
			</div>
		</Card.Root>
	);
}
