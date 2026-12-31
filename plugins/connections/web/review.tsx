// A connector an agent wrote, as a person decides on it: where calls and sign-ins go, everything it can do, and the whole
// text agents would read. Its words are an agent's, so what Pi would really send stands beside them.
import { CodeText, type RequestFormProps, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { EntryRendererProps } from "@earendil-works/pi-roam/v1/web/transcript";
import type { ReactNode } from "react";
import type { ConnectorAnswer, ConnectorFiles, ConnectorInput, Review, ReviewAction } from "../connector.ts";
import { messages } from "../messages.ts";
import { visible } from "../pack.ts";
import { Badge, Button, ErrorLine, Request } from "../primitives.web.ts";
import { Drawn } from "./drawn.tsx";
import { Facts, Fold, Note, Pending } from "./parts.tsx";
import { useConnectionsPage } from "./route.ts";
import styles from "./styles.module.css";

const SIGN_IN = {
	none: "connectorNone",
	key: "connectorKey",
	app: "connectorApp",
	service: "connectorService",
} as const satisfies Record<Review["signIn"], string>;
const HOSTS = {
	authorize: "connectorAuthorize",
	token: "connectorToken",
	console: "connectorConsole",
	links: "connectorLinks",
} as const satisfies Record<Review["hosts"][number]["what"], string>;

type Props = RequestFormProps<ConnectorInput, ConnectorAnswer>;

export function ConnectorDescription({ input }: Pick<Props, "input">) {
	const { t } = useMessages(messages);
	const { change, title } = input.review;
	return t(change ? "connectorAskChange" : "connectorAsk", visible(title));
}

export function ConnectorForm({ answer, canAnswer, decline, failed, input, pending, status }: Props) {
	const { t } = useMessages(messages);
	const { files, line, review } = input;
	const yes = t(review.change ? "connectorChange" : "connectorAdd");
	return (
		<div data-ui="connections">
			<Request.Body>
				{status === "resolved" ? (
					<p className="text-muted-foreground" data-chosen="">
						{t("answered", yes)}
					</p>
				) : null}
				{canAnswer || status !== "resolved" ? (
					<>
						<p className="font-medium text-pretty">{t("connectorWarn")}</p>
						<ReviewShown files={files} review={review} />
					</>
				) : (
					<Fold title={t("writtenSee")}>
						<div className="flex flex-col gap-4">
							<ReviewShown files={files} review={review} />
						</div>
					</Fold>
				)}
				<ErrorLine text={failed ? t("answerFailed") : undefined} />
				{canAnswer ? (
					<>
						<p className="text-muted-foreground">{t("connectorOnlyYou")}</p>
						<Request.Footer>
							<Button disabled={pending} onClick={() => void decline()} variant="outline">
								{t(review.change ? "connectorKeep" : "connectorDont")}
							</Button>
							<Pending onClick={() => void answer({ yes: { line, files, review } })} pending={pending}>
								{yes}
							</Pending>
						</Request.Footer>
					</>
				) : null}
			</Request.Body>
		</div>
	);
}

/** All of it. Only the files themselves are a press away: everything in them that counts stands here. */
export function ReviewShown({ files, review }: { readonly files: ConnectorFiles; readonly review: Review }) {
	const { t } = useMessages(messages);
	const { about, changes, gone, headers, hosts, listed, never, reads, scopes, sends, server, signIn, skills } = review;
	const fact = (label: string, value: ReactNode) => (
		<>
			<dt>{label}</dt>
			<dd>{value}</dd>
		</>
	);
	return (
		<>
			<p className="text-pretty wrap-anywhere">{visible(about)}</p>
			<Facts>
				{fact(
					t("connectorServer"),
					server ? <strong className="font-medium">{visible(server)}</strong> : t("connectorOwnAddress"),
				)}
				{fact(t("connectorHow"), t(SIGN_IN[signIn]))}
				{hosts.map(({ host, what }) => (
					<FactRow key={`${what} ${host}`} label={t(HOSTS[what])}>
						<strong className="font-medium">{visible(host)}</strong>
					</FactRow>
				))}
				{scopes.length > 0 ? fact(t("connectorScopes"), visible(scopes.join(", "))) : null}
				{headers.length > 0 ? fact(t("connectorHeaders"), visible(headers.join(", "))) : null}
			</Facts>
			{listed ? <p className="text-pretty wrap-anywhere">{t("connectorListed")}</p> : null}
			<Actions all={reads} title={t("connectorReads")} />
			<Actions all={changes} title={t("connectorChanges")} />
			<Actions all={sends} title={t("connectorSends")} />
			<Actions all={never} title={t("connectorNever")} />
			{gone.length > 0 ? (
				<p className="text-pretty wrap-anywhere">{`${t("connectorGone")}: ${visible(gone.join(", "))}`}</p>
			) : null}
			{skills.map(({ name, text }) => (
				<section aria-label={t("connectorSkill", name)} className="flex flex-col gap-1.5" key={name}>
					<h3 className="text-sm font-medium">{t("connectorSkill", visible(name))}</h3>
					<Drawn as="text" text={text} />
				</section>
			))}
			<Fold title={t("connectorFiles")}>
				<div className="flex flex-col gap-3">
					{Object.entries(files).map(([path, text]) => (
						<section aria-label={path} key={path}>
							<p className="text-muted-foreground">{visible(path)}</p>
							<pre className={styles.exact}>
								<CodeText code={visible(text)} language={path.endsWith(".json") ? "json" : "markdown"} />
							</pre>
						</section>
					))}
				</div>
			</Fold>
		</>
	);
}

function FactRow({ children, label }: { readonly children: ReactNode; readonly label: string }) {
	return (
		<>
			<dt>{label}</dt>
			<dd>{children}</dd>
		</>
	);
}

function Actions({ all, title }: { readonly all: readonly ReviewAction[]; readonly title: string }) {
	const { t } = useMessages(messages);
	if (all.length === 0) return null;
	return (
		<section aria-label={title} className="flex flex-col gap-1.5">
			<h3 className="text-sm font-medium">{title}</h3>
			<ul className="flex flex-col gap-2">
				{all.map(({ how, name, news, title }) => (
					<li className="flex flex-col gap-0.5" key={name}>
						<span>
							{visible(title)}{" "}
							{news ? <Badge>{t(news === "new" ? "connectorNew" : "connectorChanged")}</Badge> : null}
						</span>
						<code className="text-xs wrap-anywhere text-muted-foreground">{visible(how)}</code>
					</li>
				))}
			</ul>
		</section>
	);
}

/** In the chat, once it is added: the way to connect an account. */
export function ConnectorEntry({ entry }: EntryRendererProps<{ readonly title: string; readonly change: boolean }>) {
	const { t } = useMessages(messages);
	const page = useConnectionsPage();
	const { change, title } = entry.data;
	return (
		<Note
			act={t("connectorOpen")}
			onAct={() => page?.open()}
			title={t(change ? "connectorUpdated" : "connectorAdded", visible(title))}
			tone="information"
		>
			{t(change ? "connectorUpdatedText" : "connectorAddedText")}
		</Note>
	);
}
