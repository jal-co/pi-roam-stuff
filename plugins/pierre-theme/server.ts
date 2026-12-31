// Pierre Dark on the server: a head script for every page that adopts the theme's stylesheet before the first paint.
// The page's CSP (`style-src 'self'`) refuses an inline `<style>`, but not a constructed stylesheet.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { COMPOSER_SCRIPT } from "./composer.ts";
import { themeSheet } from "./sheet.ts";
import { SUGGESTIONS_SCRIPT } from "./suggestions.ts";
import { STEPS_FOLD_SCRIPT } from "./steps-fold.ts";

/** The head script: the sheet, adopted after the document's own (so it wins over the brand's dark tokens). */
const SCRIPT = `(() => {
	try {
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(${JSON.stringify(themeSheet())});
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
	} catch {}
})();`;

export default defineFacet((_host, self) => {
	// One contribution per plugin: the sheet's script, then the page's.
	self.contribute(PageHeadScripts, { source: `${SCRIPT}\n${SUGGESTIONS_SCRIPT}\n${STEPS_FOLD_SCRIPT}\n${COMPOSER_SCRIPT}`, when: "always" });
});
