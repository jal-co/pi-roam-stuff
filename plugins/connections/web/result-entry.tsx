// What a service gave back, in the chat: its pack picks one of these views and the fields in it, Pi draws them.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { EntryRendererProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, useState } from "react";
import { messages } from "../messages.ts";
import { type Shown, type View, type ViewItem, visible } from "../pack.ts";
import { Button, Card } from "../primitives.web.ts";
import type { ServiceId } from "../services.ts";
import { Drawn, useWords } from "./drawn.tsx";
import { Logo } from "./logos.tsx";
import { Fold, Outside } from "./parts.tsx";
import styles from "./styles.module.css";

/** Rows that stand there before anybody asks for more. */
const FIRST = 5;

export function ResultEntry({ entry }: EntryRendererProps<View>) {
	const { t } = useMessages(messages);
	const words = useWords();
	const { count, cut, heading, host, items, service, title, view } = entry.data;
	const [only] = items;
	const one = view === "page" || view === "record" ? only : undefined;
	/** A thing the service gave no name, such as a post it only answers with an ID: what happened says enough. */
	const nameless = one !== undefined && view === "record" && visible(one.title) === "";
	const many = view === "list" || view === "table";
	return (
		<Card.Root asChild className="font-sans text-sm" flush variant="outline">
			<section aria-label={words(heading)} data-ui="connections">
				<header className={styles.resultHead}>
					<span className={styles.logo}>
						<Logo host={host} service={service as ServiceId} />
					</span>
					<span className={styles.oneLine}>
						<strong className={styles.thingName}>
							{one && !nameless ? nameIn(one, t("untitled")) : words(heading)}
						</strong>
						{nameless ? null : (
							<span className="text-muted-foreground">
								{one ? words(heading) : count === 0 ? t("resultNone") : t("resultCount", count)}
							</span>
						)}
					</span>
					{one?.link ? <Open link={one.link} title={title} /> : null}
				</header>
				{one ? <One item={one} /> : null}
				{many && items.length > 0 ? <Many table={view === "table"} items={items} title={title} /> : null}
				{many && count > items.length ? (
					<p className={styles.resultNote}>{t("resultRest", count - items.length)}</p>
				) : null}
				{cut ? <p className={styles.resultNote}>{t("resultCut")}</p> : null}
			</section>
		</Card.Root>
	);
}
const nameIn = ({ title }: ViewItem, otherwise: string) => visible(title) || otherwise;

/** The server let through only an address on the service's own hosts (`server/packs.ts`). */
function Open({ link, title }: { readonly link: string; readonly title: string }) {
	const { t } = useMessages(messages);
	if (URL.parse(link)?.protocol !== "https:") return null;
	return <Outside href={link}>{t("openIn", title)}</Outside>;
}

function One({ item: { fields, text } }: { readonly item: ViewItem }) {
	const { t } = useMessages(messages);
	return (
		<>
			{fields.length > 0 ? (
				<div className={styles.resultBody}>
					<Said fields={fields} />
				</div>
			) : null}
			{text ? (
				<div className={styles.resultBody}>
					<Fold title={t("content")}>
						<Drawn as="markdown" text={text} />
					</Fold>
				</div>
			) : null}
		</>
	);
}

function Said({ fields }: { readonly fields: readonly Shown[] }) {
	const words = useWords();
	return (
		<dl className={styles.fields}>
			{fields.map(({ as, label, value, words: means }) => (
				<div key={label.en}>
					<dt>{words(label)}</dt>
					<dd>{means ? words(means) : <Drawn as={as ?? "text"} text={value} />}</dd>
				</div>
			))}
		</dl>
	);
}

function Many({
	items,
	table,
	title,
}: {
	readonly items: readonly ViewItem[];
	readonly table: boolean;
	readonly title: string;
}) {
	const { t } = useMessages(messages);
	const words = useWords();
	const [all, setAll] = useState(false);
	const rows = all ? items : items.slice(0, FIRST);
	const name = (item: ViewItem): ReactNode => {
		const said = nameIn(item, t("untitled"));
		return item.link ? (
			<a
				aria-label={`${said}: ${t("openIn", title)}`}
				className={styles.inText}
				href={item.link}
				rel="noopener noreferrer"
				target="_blank"
			>
				{said}
			</a>
		) : (
			said
		);
	};
	const kinds = new Map(items.flatMap(({ fields }) => fields.map(({ as, label }) => [label.en, as])));
	const kindOf = (label: string) => {
		const as = kinds.get(label);
		return as === "amount" || as === "number" ? "number" : as === "date" ? "date" : undefined;
	};
	const labels = [...new Map(items.flatMap(({ fields }) => fields.map(({ label }) => [label.en, label]))).values()];
	return (
		<>
			{table ? (
				<div className={styles.resultTable}>
					<table>
						<thead>
							<tr>
								<th />
								{labels.map((label) => (
									<th data-kind={kindOf(label.en)} key={label.en}>
										{words(label)}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{rows.map((item, place) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: a result never changes
								<tr key={place}>
									<td>{name(item)}</td>
									{labels.map((label) => {
										const field = item.fields.find((one) => one.label.en === label.en);
										return (
											<td data-kind={kindOf(label.en)} key={label.en}>
												{field?.words ? (
													words(field.words)
												) : field ? (
													<Drawn as={field.as ?? "text"} row text={field.value} />
												) : null}
											</td>
										);
									})}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<ul className={styles.resultList}>
					{rows.map((item, place) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: a result never changes
						<li key={place}>
							<span>{name(item)}</span>
							{item.fields.length > 0 ? (
								<span className="text-muted-foreground">
									{item.fields.map(({ as, label, value, words: means }, at) => (
										<span key={label.en}>
											{at > 0 ? ", " : ""}
											{as === "date" ? `${words(label)}: ` : ""}
											{means ? words(means) : <Drawn as={as ?? "text"} text={value} />}
										</span>
									))}
								</span>
							) : null}
						</li>
					))}
				</ul>
			)}
			{items.length > FIRST ? (
				<div className={styles.resultMore}>
					<Button aria-expanded={all} onClick={() => setAll(!all)} size="small" variant="ghost">
						{all ? t("showLess") : t("resultMore", items.length - FIRST)}
					</Button>
				</div>
			) : null}
		</>
	);
}
