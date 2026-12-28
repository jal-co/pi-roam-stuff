// Pi Roam's shared controls, drawn with Primitives wherever a plugin places them.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	CheckRow,
	Components,
	componentOf,
	ConfirmSheet,
	ErrorLine,
	InputRow,
	PickRow,
	SearchField,
	SwitchRow,
} from "@earendil-works/pi-roam/v1/web";
import { KitConfirm } from "./confirm.tsx";
import { messages } from "./plugin.ts";
import { KitCheckRow, KitErrorLine, KitInputRow, KitPickRow, KitSearchField, KitSwitchRow } from "./rows.tsx";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	self.contribute(Components, [
		componentOf(SwitchRow, KitSwitchRow, { replaces: true }),
		componentOf(CheckRow, KitCheckRow, { replaces: true }),
		componentOf(PickRow, KitPickRow, { replaces: true }),
		componentOf(InputRow, KitInputRow, { replaces: true }),
		componentOf(SearchField, KitSearchField, { replaces: true }),
		componentOf(ErrorLine, KitErrorLine, { replaces: true }),
		componentOf(ConfirmSheet, KitConfirm, { replaces: true }),
	]);
});
