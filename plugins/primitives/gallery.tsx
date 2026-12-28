// The gallery: every part in the theme that is on, the names a theme finds them by, and how well its colours read. It is an
// app that no list shows, reached by its command or its address, so it takes no room in anyone's sidebar.
import {
	type AppProps,
	type Command,
	homePath,
	navigate,
	useAction,
	useCommand,
	useLinks,
	useMe,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { PluginsApp, Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type DrawnText, measureParts, measureTokens, needed, PAIRS } from "./contrast.ts";
import styles from "./gallery.module.css";
import { Buttons, Cards, Fields, Lists, Moving, Overlays, States } from "./gallery-parts.tsx";
import { Glass } from "./icons.tsx";
import { messages } from "./messages.ts";
import { primitivesPlugin } from "./plugin.ts";
import { Badge, Button, ErrorLine, Tabs } from "./primitives.web.ts";

export const GalleryApp = primitivesPlugin.app("gallery");
export const OpenGallery: Command = {
	id: primitivesPlugin.id("open-gallery"),
	title: messages.message("open"),
	icon: Glass,
};

const GUIDE = homePath(["plugin", "jalco.primitives", "topic", "themes"], PluginsApp);
const SCHEMES = ["system", "light", "dark"] as const;
const SECTIONS = [
	["buttons", Buttons],
	["fields", Fields],
	["cards", Cards],
	["overlays", Overlays],
	["moving", Moving],
	["lists", Lists],
	["states", States],
] as const;

export function GalleryCommand() {
	useCommand(OpenGallery, () => navigate(homePath([], GalleryApp)));
	return null;
}

export function Gallery({ focus }: AppProps) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const me = useMe();
	const [scheme, setScheme] = usePreference(Theme);
	const change = useAction();
	const parts = useRef<HTMLDivElement>(null);
	// A link followed from here keeps this app, which shows no place: it goes on to where the place shows itself.
	useLayoutEffect(() => {
		if (focus !== null) links.replace(focus, { kind: "default" });
	}, [focus, links]);
	if (focus !== null) return null;
	return (
		<main className={styles.page} data-primitives-gallery="">
			<div className={styles.column}>
				<header className={styles.head}>
					<h1>{t("title")}</h1>
					<p>{t("intro")}</p>
					<div className={styles.tools}>
						<Tabs.Root
							onValueChange={(next) => {
								const picked = SCHEMES.find((each) => each === next);
								if (picked !== undefined) change.run((ctx) => setScheme(picked, ctx));
							}}
							value={scheme}
						>
							<Tabs.List aria-label={t("scheme")}>
								{SCHEMES.map((each) => (
									<Tabs.Trigger key={each} value={each}>
										{t(each)}
									</Tabs.Trigger>
								))}
							</Tabs.List>
						</Tabs.Root>
						{me?.kind === "person" && me.owner ? (
							<Button asChild variant="link">
								<a href={GUIDE}>{t("guide")}</a>
							</Button>
						) : null}
					</div>
					<ErrorLine text={change.error} />
				</header>
				<div className={styles.parts} ref={parts}>
					{SECTIONS.map(([name, Section]) => (
						<section aria-labelledby={`gallery-${name}`} key={name}>
							<h2 id={`gallery-${name}`}>{t(name)}</h2>
							<div className={styles.grid}>
								<Section />
							</div>
						</section>
					))}
				</div>
				<Contrast parts={parts} />
			</div>
		</main>
	);
}

type Measured = { readonly tokens: readonly number[]; readonly drawn: readonly DrawnText[] };

/** Measured again as the page turns light or dark, once the parts' own colour changes have run out. */
function useMeasured(parts: { readonly current: HTMLDivElement | null }): Measured | undefined {
	const [measured, setMeasured] = useState<Measured>();
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const measure = () => {
			clearTimeout(timer);
			timer = setTimeout(() => {
				if (parts.current !== null) setMeasured({ tokens: measureTokens(), drawn: measureParts(parts.current) });
			}, 400);
		};
		measure();
		const watch = new MutationObserver(measure);
		watch.observe(document.documentElement, { attributeFilter: ["data-color-scheme"] });
		const device = matchMedia("(prefers-color-scheme: dark)");
		device.addEventListener("change", measure);
		return () => {
			clearTimeout(timer);
			watch.disconnect();
			device.removeEventListener("change", measure);
		};
	}, [parts]);
	return measured;
}

function Contrast({ parts }: { readonly parts: { readonly current: HTMLDivElement | null } }) {
	const { t } = useMessages(messages);
	const measured = useMeasured(parts);
	const low = measured?.drawn.filter(({ ratio }) => ratio < 4.5) ?? [];
	return (
		<section aria-labelledby="gallery-contrast" className={styles.contrast}>
			<h2 id="gallery-contrast">{t("contrast")}</h2>
			<p>{t("contrastNote")}</p>
			{measured === undefined ? null : (
				<>
					<ul>
						{PAIRS.map(([ink, ground], at) => (
							<Row
								key={`${ink} ${ground}`}
								name={`${ink} / ${ground}`}
								needs={needed(ink)}
								ratio={measured.tokens[at] ?? 0}
								sample={{ background: `var(--semantic-color-${ground})`, color: `var(--semantic-color-${ink})` }}
							/>
						))}
					</ul>
					<h3>{t("drawn")}</h3>
					<p>
						{low.length === 0
							? t("drawnFine", measured.drawn.length)
							: t("drawnLow", low.length, measured.drawn.length)}
					</p>
					<ul data-gallery-low={low.length}>
						{low.map(({ part, words, ratio }, at) => (
							<Row key={`${part} ${words} ${at}`} name={`${part}: ${words}`} needs={4.5} ratio={ratio} />
						))}
					</ul>
				</>
			)}
		</section>
	);
}

function Row(props: {
	readonly name: string;
	readonly ratio: number;
	readonly needs: number;
	readonly sample?: { readonly background: string; readonly color: string };
}) {
	const { t } = useMessages(messages);
	const passes = props.ratio >= props.needs;
	return (
		<li>
			{props.sample === undefined ? null : (
				<span aria-hidden="true" className={styles.sample} style={props.sample}>
					{t("sample")}
				</span>
			)}
			<code>{props.name}</code>
			<span className={styles.ratio}>{(Math.floor(props.ratio * 10) / 10).toFixed(1)}</span>
			<Badge tone={passes ? "positive" : "danger"}>{t(passes ? "passes" : "low")}</Badge>
		</li>
	);
}
