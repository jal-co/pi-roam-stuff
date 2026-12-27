import { CheckRow, useAction } from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { RailPanelPreference } from "./contract.ts";
import { ErrorLine } from "./kit/kit.js";
import { useWantedRow } from "./preferences-link.ts";

export function RailPanelRow({ label, description }: PreferenceControlProps) {
	const [shown, setShown] = usePreference(RailPanelPreference);
	const action = useAction();
	useWantedRow("[data-subscriptions-rail-checkbox]");
	return (
		<>
			<CheckRow
				checked={shown}
				data={{ "data-subscriptions-rail-checkbox": "" }}
				description={description}
				disabled={action.pending}
				label={label}
				onChange={(next) => void action.run((ctx) => setShown(next, ctx))}
			/>
			{action.error === undefined ? null : (
				<li data-ui="kit">
					<ErrorLine text={action.error} />
				</li>
			)}
		</>
	);
}
