// The coding app's rail as one list: the sessions by repository (`threads.tsx`), then what other plugins add to the rail.
// A chat starts from the + of its repository, or of No project (`new-chat.tsx`).
import { useMessages, useMessageText } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailSection, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { Rail, Separator, Tooltip } from "./primitives.web.ts";
import { useOwnEndings } from "./endings.ts";
import { useMarksForMenus } from "./marks-held.ts";
import { messages } from "./messages.ts";
import { SnoozeSheet } from "./snooze-sheet.tsx";
import styles from "./threads.module.css";
import { Threads } from "./threads.tsx";

/** The coding app's own body sections (its pins, its project tree): this list stands for both, but for a guest. */
const REPLACED: ReadonlySet<string> = new Set(["pi.coding.pinned-section", "pi.coding.places"]);

/** The pins' place among the body's sections: what orders itself before them stands above the sessions. */
const PINS = 10;

export function ThreadsRail({ model: given }: { readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const model = useOwnEndings(given);
	const { root, sections } = model;
	const places = sections.filter((section) => section.slot === "body" && section.order < PINS);
	useMarksForMenus();
	const bodies = (own: boolean) =>
		sections.map((section) =>
			section.slot === "body" && section.order >= PINS && REPLACED.has(section.part) === own ? (
				<Body key={section.part} model={model} section={section} />
			) : null,
		);
	return (
		<nav aria-label={t("rail")} className={styles.rail} data-coding-rail={root} data-ui="threads">
			<Tooltip.Group>
				<div className="flex min-h-full w-full flex-1 flex-col font-sans text-sidebar-foreground">
					<div className="flex flex-col gap-2 p-2">
						<Rail.List>
							{sections.map(({ slot, part, component: Section }) =>
								slot === "header" ? (
									<Rail.Item className={styles.header} key={part}>
										<Section model={model} root={root} />
									</Rail.Item>
								) : null,
							)}
						</Rail.List>
					</div>
					<div className="flex min-h-0 flex-1 flex-col overflow-visible" data-coding-browse="">
						{/* One list of places to go, whichever plugin each is from. */}
						{places.length === 0 ? null : (
							<>
								<div className="px-2">
									<Separator />
								</div>
								<div className="flex flex-col py-2 *:py-0">
									{places.map((section) => (
										<Body key={section.part} model={model} section={section} />
									))}
								</div>
							</>
						)}
						<Threads instead={bodies(true)} model={model}>
							{bodies(false)}
						</Threads>
					</div>
				</div>
			</Tooltip.Group>
			<SnoozeSheet />
		</nav>
	);
}

/** Another plugin's body section. */
function Body({ section, model }: { readonly section: CodingRailSection; readonly model: RailModel }) {
	const text = useMessageText();
	const { part, title, component: Section } = section;
	return (
		<Rail.Group className="empty:hidden" data-coding-section={part}>
			{title === undefined ? null : <Rail.Label>{text(title)}</Rail.Label>}
			<div className="w-full text-sm">
				<Section model={model} root={model.root} />
			</div>
		</Rail.Group>
	);
}
