// The row at the end of Global's Things list, and the dialog it opens. The row is there exactly while the list is, so it
// also carries the rule that hides.
import { PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	useAction,
	useMessages,
	useWorkspace,
	ValueRow,
	VisibilityOffIcon,
} from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useLayoutEffect, useState } from "react";
import { HiddenEntries } from "./contract.ts";
import { type Entry, useEntries } from "./entries.ts";
import { hideCss } from "./hide-css.ts";
import { messages } from "./messages.ts";
import { Button, Dialog, ErrorLine, Field, Switch } from "./primitives.web.ts";

const INFO = ["info"] as const;

export function ChooseRow() {
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	return pi.kind === "ready" ? <Row global={pi.held.data.info.workspace} /> : null;
}

function Row({ global }: { readonly global: WorkspaceId }) {
	const { t } = useMessages(messages);
	const entries = useEntries(global);
	const [hidden] = usePreference(HiddenEntries);
	const [open, setOpen] = useState(false);
	const away = entries?.filter((entry) => hidden.includes(entry.key)) ?? [];
	useStyles(hideCss(global, away));
	if (entries === undefined) return null;
	return (
		<>
			<ValueRow
				data={{ "data-hide-things-open": "" }}
				Icon={VisibilityOffIcon}
				label={t("row")}
				onChoose={() => setOpen(true)}
				value={away.length === 0 ? undefined : t("hidden", away.length)}
			/>
			{open ? <ChooseDialog entries={entries} onClose={() => setOpen(false)} /> : null}
		</>
	);
}

/** Styles on the page while this is mounted. The page's CSP refuses an inline `<style>`, but not a constructed stylesheet. */
function useStyles(css: string) {
	useLayoutEffect(() => {
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(css);
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [css]);
}

function ChooseDialog({ entries, onClose }: { readonly entries: readonly Entry[]; readonly onClose: () => void }) {
	const { t } = useMessages(messages);
	const [saved, save] = usePreference(HiddenEntries);
	// Each save replaces the whole list, so a second press builds on the first one before that is saved.
	const [wanted, setWanted] = useState<string[]>();
	const action = useAction();
	const hidden = wanted ?? saved;
	const change = async (next: string[]) => {
		setWanted(next);
		const result = await action.overlap((ctx) => save(next, ctx));
		if (result.kind === "failed") setWanted(undefined);
	};
	return (
		<Dialog.Root onClose={onClose}>
			<Dialog.Content closeLabel={t("close")} data-ui="hide-things">
				<Dialog.Header>
					<Dialog.Title>{t("title")}</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body>
					<ul className="m-0 flex list-none flex-col p-0">
						{entries.map(({ key, name, kind, Icon }) => (
							<li key={key}>
								<Field.Root className="flex min-h-9 items-center gap-3 pointer-coarse:min-h-11" orientation="horizontal">
									<Field.Label className="flex min-w-0 flex-1 items-center gap-3 self-stretch">
										<span aria-hidden className="flex shrink-0 text-muted-foreground">
											<Icon />
										</span>
										<span className="min-w-0 truncate">{name}</span>
										{kind === undefined ? null : <span className="shrink-0 text-muted-foreground">{kind}</span>}
									</Field.Label>
									<Switch
										checked={!hidden.includes(key)}
										data-hide-things-entry={key}
										onCheckedChange={(shown) =>
											void change(shown ? hidden.filter((each) => each !== key) : [...hidden, key])
										}
									/>
								</Field.Root>
							</li>
						))}
					</ul>
				</Dialog.Body>
				<Dialog.Footer>
					<ErrorLine text={action.error} />
					<Button disabled={hidden.length === 0} onClick={() => void change([])} variant="outline">
						{t("showAll")}
					</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	);
}
