// Pi's own question where a rule says ask: what the call does, everything it passes on, and yes or no.
import { type RequestFormProps, useMessages } from "@earendil-works/pi-roam/v1/web";
import { namedIn } from "../about.ts";
import { ChevronDownIcon } from "../drawn/icons.js";
import type { Mail } from "../mail.ts";
import { messages } from "../messages.ts";
import { ownCard, toolWords } from "../own-cards.ts";
import { spoken, visible } from "../pack.ts";
import { Button, Collapsible, ErrorLine, Request } from "../primitives.web.ts";
import type { ConsentAnswer, ConsentInput } from "../requests.ts";
import { builtIn, kindOf, titleOf } from "../services.ts";
import { Drawn, useWords } from "./drawn.tsx";
import { Exact, Fields, nameOf, thingsIn } from "./given.tsx";
import { Logo } from "./logos.tsx";
import { Pending } from "./parts.tsx";
import styles from "./styles.module.css";

const isLong = (text: string) => text.length > 600 || text.split("\n").length > 12;

type Props = RequestFormProps<ConsentInput, ConsentAnswer>;

/** The card's one heading: what the call does. */
export function ConsentDescription({ input }: Pick<Props, "input">) {
	const { t } = useMessages(messages);
	const words = useWords();
	const { card, host, mail, service, tool } = input;
	if (mail) return t("mailAsk");
	const own = toolWords(service, tool);
	if (!card && !host && !own)
		return t(kindOf(service, tool) === "draft" ? "askDraft" : service === "gmail" ? "askRead" : "askReadFiles");
	const title = titleOf(service, input.title);
	const what = card ? words(card.heading) : own ? words(own) : visible(spoken(tool));
	// A service's own words never stand there as if they were Pi's.
	return what.toLowerCase().includes(title.toLowerCase()) ? what : `${title}: ${what}`;
}

export function ConsentForm({ answer, canAnswer, decline, failed, input, pending, status }: Props) {
	const { t } = useMessages(messages);
	const { about, account, arguments: given, card, line, mail, service, tool } = input;
	const yes = mail ? "send" : "allowOnce";
	const send = () =>
		void answer({
			yes: {
				service,
				tool,
				arguments: given,
				line,
				...(account === undefined ? {} : { account }),
				...(mail ? { mail } : {}),
				...(card ? { card } : {}),
				...(about ? { about } : {}),
			},
		});
	// Over: one line, and all of it again on a press. A mail stays as it was.
	if (status !== undefined && status !== "open" && !canAnswer && !mail) return <Over input={input} status={status} />;
	const buttons = canAnswer ? (
		<>
			<Button disabled={pending} variant="outline" onClick={() => void decline()}>
				{t(mail ? "dontSend" : "deny")}
			</Button>
			<Pending onClick={send} pending={pending}>
				{t(yes)}
			</Pending>
		</>
	) : null;
	return (
		<div data-ui="connections">
			<Request.Body>
				{/* The one yes there is: a no is a decline, which Pi names itself. */}
				{status === "resolved" ? (
					<p className="text-muted-foreground" data-chosen="">
						{t("answered", t(yes))}
					</p>
				) : null}
				<Call input={input} />
				{/* A long mail ends far from its recipients: they stand by the buttons again. */}
				{mail && canAnswer && isLong(mail.text) ? (
					<p className="wrap-anywhere">{t("mailGoesTo", [...mail.to, ...mail.cc, ...mail.bcc].join(", "))}</p>
				) : null}
				<ErrorLine text={failed ? t("answerFailed") : undefined} />
				{mail ? buttons && <Request.Footer>{buttons}</Request.Footer> : <Exact call={input}>{buttons}</Exact>}
			</Request.Body>
		</div>
	);
}

/** Who it goes to: the service, the account where that says more, and the server it really is. */
export function Whose({
	input,
}: {
	readonly input: Pick<ConsentInput, "account" | "card" | "host" | "service" | "title">;
}) {
	const { account, card, service } = input;
	const host = card?.host ?? input.host ?? "";
	const title = titleOf(service, input.title);
	return (
		<div className={styles.whose}>
			<span className={styles.logo}>
				<Logo host={host} service={service} />
			</span>
			<span className="text-muted-foreground">
				{[title, account === title ? "" : (account ?? ""), host].filter(Boolean).map(visible).join(", ")}
			</span>
		</div>
	);
}

function Call({ input }: { readonly input: ConsentInput }) {
	const words = useWords();
	const { account, arguments: given, card, mail } = input;
	return (
		<>
			<Whose input={input} />
			{mail || card ? null : <Subject input={input} />}
			{mail ? <WholeMail account={account} mail={mail} /> : null}
			{!mail && builtIn(input.service) && card?.facts ? (
				<ul className={styles.concerns} data-facts="">
					{card.facts.map((fact) => (
						<li key={fact.en}>{words(fact)}</li>
					))}
				</ul>
			) : null}
			{!mail && Object.keys(given).length > 0 ? (
				<Fields card={card ?? ownCard(input.service, input.tool)} value={given} />
			) : null}
			{!mail && !builtIn(input.service) && card?.facts ? (
				<p className="text-muted-foreground" data-facts="">
					{card.facts.map(words).join(", ")}
				</p>
			) : null}
		</>
	);
}

/** The mail or file a call names by its ID, as far as Pi knows it. All of it is others' text. */
function Subject({ input: { about, arguments: given, service } }: { readonly input: ConsentInput }) {
	const { t } = useMessages(messages);
	if (!about)
		return namedIn(service, given) ? <span className="text-muted-foreground">{t("aboutUnknown")}</span> : null;
	const { date, from, title, what } = about;
	const isMail = what === "mail" || what === "thread" || what === "draft";
	return (
		<>
			<dl className={styles.fields} data-about="">
				<div className={styles.long}>
					<dt>{t(`what_${what}`)}</dt>
					<dd className={styles.main}>{visible(title) || t(isMail ? "noSubject" : "untitled")}</dd>
				</div>
				{from ? (
					<div>
						<dt>{t("mailFrom")}</dt>
						<dd>{visible(from)}</dd>
					</div>
				) : null}
				{date ? (
					<div>
						<dt>{t("aboutDate")}</dt>
						<dd>
							<Drawn as="date" text={date} />
						</dd>
					</div>
				) : null}
			</dl>
			<span className="text-muted-foreground">{t("aboutFrom")}</span>
		</>
	);
}

function Over({ input, status }: { readonly input: ConsentInput; readonly status: Props["status"] }) {
	const { t } = useMessages(messages);
	const words = useWords();
	const { arguments: given, card, service, tool } = input;
	const things = thingsIn(given);
	const [first] = things;
	const names = card ?? ownCard(service, tool);
	const about = visible(input.about?.title ?? "") || nameOf(given, names, words) || nameOf(first, names, words);
	return (
		<Collapsible.Root data-ui="connections">
			<Collapsible.Trigger className={styles.overRow}>
				<span className={styles.logo}>
					<Logo host={card?.host ?? input.host} service={service} />
				</span>
				<span className={styles.overWords}>
					{things.length > 1 && about ? t("andMore", about, things.length - 1) : about || t("details")}
					{status === "resolved" ? (
						<span className="text-muted-foreground">{`, ${t("answered", t("allowOnce"))}`}</span>
					) : null}
				</span>
				<ChevronDownIcon />
			</Collapsible.Trigger>
			<Collapsible.Content className={styles.overOpen}>
				<div className="flex flex-col gap-3">
					<Call input={input} />
					<Exact call={input} />
				</div>
			</Collapsible.Content>
		</Collapsible.Root>
	);
}

/** Everything that goes out, as plain text. Nothing folds or scrolls away, neither before the answer nor after it. */
function WholeMail({ account, mail }: { readonly account: string | undefined; readonly mail: Mail }) {
	const { t } = useMessages(messages);
	const { attachments, bcc, cc, from, plain, reply, subject, text, to } = mail;
	const rows: readonly (readonly [
		"mailFrom" | "mailTo" | "mailCc" | "mailBcc" | "mailSubject" | "mailFiles",
		readonly string[],
	])[] = [
		...(from === account ? [] : [["mailFrom", [from]] as const]),
		["mailTo", to],
		["mailCc", cc],
		["mailBcc", bcc],
		["mailSubject", subject === "" ? [] : [subject]],
		["mailFiles", attachments],
	];
	const none = rows.filter(([, all]) => all.length === 0).map(([name]) => t(name));
	return (
		<>
			<dl className={styles.fields}>
				{rows
					.filter(([, all]) => all.length > 0)
					.map(([name, all]) => (
						<div key={name}>
							<dt>{t(name)}</dt>
							<dd className={name === "mailSubject" ? styles.main : styles.several}>
								{all.map((one, at) => (
									<span key={`${at} ${one}`}>{one}</span>
								))}
							</dd>
						</div>
					))}
			</dl>
			{none.length > 0 ? <span className="text-muted-foreground">{t("mailNone", none.join(", "))}</span> : null}
			{reply ? <span className="text-muted-foreground">{t("mailReply")}</span> : null}
			<section aria-label={t("mailText")} className={styles.mailText}>
				{text}
			</section>
			{plain === undefined ? null : (
				<>
					<span className="text-muted-foreground">{t("mailPlain")}</span>
					<section aria-label={t("mailPlain")} className={styles.mailText}>
						{plain}
					</section>
				</>
			)}
		</>
	);
}
