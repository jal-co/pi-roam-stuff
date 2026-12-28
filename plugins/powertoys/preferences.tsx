// PowerToys' rows in Your preferences > Preferences, each a preference on or off.
import type { MessageData, Preference } from "@earendil-works/pi-roam/v1";
import { CheckRow, useAction, useMe } from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import type { ComponentType } from "react";
import {
	FocusTitlePreference,
	HideInvitePreference,
	LocalImagesPreference,
	PaneControlsPreference,
	SystemMetersPreference,
	TerminalDropPastePreference,
	TimingPanePreference,
} from "./contract.ts";
import { ErrorLine } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import { useWantedRow } from "./preferences-link.ts";

const FIRST = `[data-powertoys-preference="${TimingPanePreference.name}"]`;

function rowOf(preference: Preference<boolean>) {
	return function PreferenceRow({ label, description }: PreferenceControlProps) {
		const [enabled, setEnabled] = usePreference(preference);
		const action = useAction();
		return (
			<>
				<CheckRow
					checked={enabled}
					data={{ "data-powertoys-preference": preference.name }}
					description={description}
					disabled={action.pending}
					label={label}
					onChange={(next) => void action.run((ctx) => setEnabled(next, ctx))}
				/>
				{action.error === undefined ? null : (
					<li data-ui="powertoys">
						<ErrorLine text={action.error} />
					</li>
				)}
			</>
		);
	};
}

const TimingRow = rowOf(TimingPanePreference);
const MetersRow = rowOf(SystemMetersPreference);

function FirstRow(props: PreferenceControlProps) {
	useWantedRow(FIRST);
	return <TimingRow {...props} />;
}

function OwnersRow(props: PreferenceControlProps) {
	const me = useMe();
	return me?.kind === "person" && me.owner ? <MetersRow {...props} /> : null;
}

type Row = {
	readonly preference: Preference<boolean>;
	readonly title: MessageData;
	readonly description: MessageData;
	readonly component: ComponentType<PreferenceControlProps>;
};

export const PREFERENCE_ROWS: readonly Row[] = [
	{
		preference: TimingPanePreference,
		title: messages.message("timingPaneLabel"),
		description: messages.message("timingPaneDescription"),
		component: FirstRow,
	},
	{
		preference: SystemMetersPreference,
		title: messages.message("systemMetersLabel"),
		description: messages.message("systemMetersDescription"),
		component: OwnersRow,
	},
	{
		preference: PaneControlsPreference,
		title: messages.message("paneControlsLabel"),
		description: messages.message("paneControlsDescription"),
		component: rowOf(PaneControlsPreference),
	},
	{
		preference: TerminalDropPastePreference,
		title: messages.message("terminalDropPasteLabel"),
		description: messages.message("terminalDropPasteDescription"),
		component: rowOf(TerminalDropPastePreference),
	},
	{
		preference: FocusTitlePreference,
		title: messages.message("focusTitleLabel"),
		description: messages.message("focusTitleDescription"),
		component: rowOf(FocusTitlePreference),
	},
	{
		preference: LocalImagesPreference,
		title: messages.message("localImagesLabel"),
		description: messages.message("localImagesDescription"),
		component: rowOf(LocalImagesPreference),
	},
	{
		preference: HideInvitePreference,
		title: messages.message("hideInviteLabel"),
		description: messages.message("hideInviteDescription"),
		component: rowOf(HideInvitePreference),
	},
];
