// A plugin's rows in Your preferences > Preferences: the way there, also from the address of the section it had before.
import { replaceAddress } from "@earendil-works/pi-roam/v1/web";
import { MeModalRoute } from "@earendil-works/pi-roam/v1/web/chrome";
import { openModalRoute, useModalRouteHref } from "@earendil-works/pi-roam/v1/web/kit";
import { useEffect } from "react";

const PREFERENCES = ["preferences"] as const;
/** The next Preferences to open was opened for this plugin's rows. */
let wanted = false;

export function openPreferences(): void {
	wanted = true;
	openModalRoute(MeModalRoute, PREFERENCES);
}

/** Sends a page loaded at the old address, `?modal=pi.chrome.me/<name>`, to Preferences. */
export function useOldSection(name: string): void {
	const href = useModalRouteHref()(MeModalRoute, PREFERENCES);
	useEffect(() => {
		if (new URLSearchParams(location.search).get("modal") !== `${MeModalRoute}/${name}`) return;
		wanted = true;
		replaceAddress(href);
	}, [href, name]);
}

/** Brings the plugin's first row, `selector`, into view where Preferences was opened for it: others' stand above. */
export function useWantedRow(selector: string): void {
	useEffect(() => {
		if (!wanted) return;
		wanted = false;
		document.querySelector(selector)?.scrollIntoView({ block: "center" });
	}, [selector]);
}
