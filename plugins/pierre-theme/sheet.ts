// The theme's whole stylesheet.
import { composerSheet } from "./composer.ts";
import { craftSheet } from "./craft.ts";
import { pierreSheet } from "./palette.ts";
import { primitivesSheet } from "./primitives.ts";
import { stepsFoldSheet } from "./steps-fold.ts";
import { suggestionsSheet } from "./suggestions.ts";
import { surfacesSheet } from "./surfaces.ts";

export const themeSheet = () =>
	pierreSheet() + craftSheet() + composerSheet() + suggestionsSheet() + surfacesSheet() + stepsFoldSheet() + primitivesSheet();

/** Puts this version's rules in the sheet a head script adopted: a page that is open keeps the old one otherwise. */
export function renewSheet(): void {
	const adopted = document.adoptedStyleSheets.find((sheet) =>
		[...sheet.cssRules].some((rule) => rule instanceof CSSLayerBlockRule && rule.name === "primitives.theme"),
	);
	adopted?.replaceSync(themeSheet());
}
