// The shared parts of `jalco.primitives` in the kit's look, for every plugin that draws
// with them. Where they stand and how they behave is theirs. Without that plugin these rules match nothing.

const text = (percent: number, on = "transparent") =>
	`color-mix(in srgb, var(--semantic-color-text-primary) ${percent}%, ${on})`;
const SURFACE = "var(--semantic-color-background-surface)";
const RAISED = text(6, SURFACE);
const QUIET = text(8, SURFACE);
const RING = `border-color: var(--semantic-color-focus-ring);
		outline: 3px solid color-mix(in oklab, var(--semantic-color-focus-ring) 50%, transparent);`;
const UI = "0.875rem / calc(1.25 / 0.875) var(--semantic-font-family-ui)";
const MENU_ROWS = `:is([data-primitive="menu-item"], [data-primitive="menu-checkbox-item"], [data-primitive="menu-radio-item"], [data-primitive="menu-sub-trigger"])`;
const FIELDS = `:is([data-primitive="input"], [data-primitive="textarea"], [data-primitive="select"], [data-primitive="input-group"])`;
const DARK = `:root[data-color-scheme="dark"]`;

/** A rule for dark, chosen in Your settings or by the device: a page that follows the device has no attribute. */
const dark = (selector: string, declarations: string) => `${DARK} ${selector} {
${declarations}
	}
	@media (prefers-color-scheme: dark) {
		:root:not([data-color-scheme]) ${selector} {
${declarations}
		}
	}`;

const RAIL_ROW = text(9, "var(--semantic-color-background-canvas)");

/** A badge or a notice says its tone in its words; the fill is a breath of the same colour. */
const TONES = Object.entries({
	information: "information",
	positive: "positive",
	warning: "warning",
	danger: "negative",
})
	.map(([tone, color]) => {
		const own = `var(--semantic-color-text-${color})`;
		return `[data-primitive="badge"][data-tone="${tone}"] {
		--tone: ${own};
		--tone-fill: color-mix(in oklab, ${own} 10%, transparent);
	}
	[data-primitive="alert"][data-tone="${tone}"] {
		--tone: color-mix(in oklab, ${own} 90%, transparent);
	}
	${dark(`[data-primitive="badge"][data-tone="${tone}"]`, `		--tone-fill: color-mix(in oklab, ${own} 20%, transparent);`)}`;
	})
	.join("\n\t");

export function primitivesSheet(): string {
	return `
@layer primitives.base, primitives.theme;
@layer primitives.theme {
	[data-primitive="button"] {
		gap: 6px;
		block-size: 32px;
		border: 1px solid transparent;
		border-radius: 10px;
		background-clip: padding-box;
		padding: 0 10px;
		font: 500 0.875rem / calc(1.25 / 0.875) var(--semantic-font-family-ui);
		transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
	}
	[data-primitive="button"] svg {
		inline-size: 16px;
		block-size: 16px;
	}
	[data-primitive="button"][data-size="small"] {
		gap: 4px;
		block-size: 28px;
		border-radius: 8px;
		font-size: 0.8rem;
		line-height: 1.5;
	}
	[data-primitive="button"][data-size="small"]:not([data-icon-only]) svg {
		inline-size: 14px;
		block-size: 14px;
	}
	[data-primitive="button"][data-icon-only] {
		inline-size: 32px;
		padding: 0;
	}
	[data-primitive="button"][data-icon-only][data-size="small"] {
		inline-size: 28px;
	}
	[data-primitive="button"][data-size="tiny"] {
		gap: 4px;
		block-size: 24px;
		border-radius: 8px;
		padding: 0 8px;
		font-size: 0.75rem;
		line-height: 1rem;
	}
	[data-primitive="button"][data-size="tiny"] svg {
		inline-size: 12px;
		block-size: 12px;
	}
	[data-primitive="button"][data-icon-only][data-size="tiny"] {
		inline-size: 24px;
		padding: 0;
	}
	[data-primitive="button"][data-variant="link"] {
		color: var(--semantic-color-background-fill-primary);
		text-underline-offset: 4px;
	}
	[data-primitive="button"][data-variant="primary"] {
		--fill-hover: color-mix(in oklab, var(--semantic-color-background-fill-primary) 80%, transparent);
		--fill-active: var(--fill-hover);
	}
	[data-primitive="button"][data-variant="secondary"] {
		--fill: var(--semantic-color-background-fill-secondary-hover);
		--fill-hover: color-mix(in oklch, var(--semantic-color-background-fill-secondary-hover), var(--semantic-color-text-primary) 5%);
		--fill-active: var(--fill-hover);
		color: var(--semantic-color-text-primary);
	}
	[data-primitive="button"][data-variant="secondary"][aria-expanded="true"] {
		background-color: var(--fill);
	}
	[data-primitive="button"][data-variant="outline"] {
		--fill: ${SURFACE};
		--fill-hover: ${QUIET};
		--fill-active: ${QUIET};
		border-color: ${text(9)};
		box-shadow: none;
	}
	[data-primitive="button"][data-variant="ghost"] {
		--fill: transparent;
		--fill-hover: ${QUIET};
		--fill-active: ${QUIET};
	}
	:is([data-primitive="button"]:is([data-variant="outline"], [data-variant="ghost"]), [data-primitive="badge"][data-variant="outline"]) {
		color: inherit;
	}
	[data-primitive="button"]:is([data-variant="outline"], [data-variant="ghost"]):is(:hover, [aria-expanded="true"]) {
		color: var(--semantic-color-text-primary);
	}
	[data-primitive="button"][data-variant="danger"] {
		--fill: color-mix(in oklab, var(--semantic-color-text-negative) 10%, transparent);
		--fill-hover: color-mix(in oklab, var(--semantic-color-text-negative) 20%, transparent);
		--fill-active: var(--fill-hover);
		color: var(--semantic-color-text-negative);
	}
	${dark(
		`[data-primitive="button"][data-variant="outline"]`,
		`		--fill: ${text(4.5)};
		--fill-hover: ${text(7.5)};
		border-color: ${text(15)};`,
	)}
	${dark(`[data-primitive="button"][data-variant="ghost"]`, `		--fill-hover: color-mix(in oklab, ${QUIET} 50%, transparent);`)}
	${dark(
		`[data-primitive="button"][data-variant="danger"]`,
		`		--fill: color-mix(in oklab, var(--semantic-color-text-negative) 20%, transparent);
		--fill-hover: color-mix(in oklab, var(--semantic-color-text-negative) 30%, transparent);`,
	)}
	[data-primitive]:is(:disabled, [data-disabled=""], [data-disabled="true"]):not([data-primitive="radio-group"], [data-primitive="collapsible"]) {
		opacity: 0.5;
	}
	[data-primitive="button"]:active:not([aria-haspopup]) {
		translate: 0 1px;
	}
	:is([data-primitive="button"], [data-primitive="tabs-trigger"], [data-primitive="checkbox"], [data-primitive="radio"], [data-primitive="switch"], [data-primitive="item"], ${FIELDS}):focus-visible,
	[data-primitive="input-group"]:has(> :is(input, textarea):focus-visible) {
		${RING}
	}
	[data-primitive="button"][data-variant="danger"]:focus-visible {
		border-color: color-mix(in oklab, var(--semantic-color-text-negative) 40%, transparent);
		outline-color: color-mix(in oklab, var(--semantic-color-text-negative) 30%, transparent);
	}
	[data-primitive="input-group"] > :is(input, textarea):focus-visible {
		outline: none;
	}
	[data-primitive="rail-row"]:focus-visible {
		outline: 2px solid var(--semantic-color-focus-ring);
		outline-offset: -2px;
	}

	[data-primitive="dialog-overlay"] {
		background: rgb(0 0 0 / 0.1);
		backdrop-filter: blur(4px);
		animation-duration: 100ms;
	}
	[data-primitive="dialog-content"] {
		max-inline-size: 24rem;
		border: 0;
		border-radius: 14px;
		background: ${RAISED};
		box-shadow: 0 0 0 1px ${text(10)};
		font: 400 0.875rem / calc(1.25 / 0.875) var(--semantic-font-family-ui);
		animation-duration: 100ms;
	}
	[data-primitive="dialog-header"] {
		gap: 8px;
		padding: 16px;
	}
	[data-primitive="dialog-body"] {
		gap: 16px;
		padding: 0 16px 16px;
	}
	[data-primitive="dialog-content"]:has(> [data-primitive="dialog-body"]):not(:has([data-primitive="dialog-header"])) {
		padding-block-start: 16px;
	}
	[data-primitive="dialog-corner"] {
		inset-block-start: 8px;
		inset-inline-end: 8px;
	}
	[data-primitive="dialog-title"] {
		font: 500 1rem / 1 var(--semantic-font-family-ui);
	}
	[data-primitive="dialog-footer"] {
		gap: 8px;
		border-block-start: 1px solid ${text(9)};
		background: color-mix(in oklab, ${QUIET} 50%, transparent);
		padding: 16px;
	}

	:is([data-primitive="menu-content"], [data-primitive="menu-sub-content"], [data-primitive="popover-content"], [data-primitive="hover-card-content"]) {
		border: 0;
		border-radius: 10px;
		background: ${RAISED};
		box-shadow: 0 0 0 1px rgb(0 0 0 / 0.07), 0 2px 6px -2px rgb(0 0 0 / 0.08), 0 12px 32px -12px rgb(0 0 0 / 0.18);
		padding: 4px;
		font: 400 0.875rem / calc(1.25 / 0.875) var(--semantic-font-family-ui);
	}
	[data-primitive="menu-content"] {
		min-inline-size: max(var(--trigger-width), 8rem);
	}
	:is([data-primitive="popover-content"], [data-primitive="hover-card-content"]) {
		gap: 10px;
		padding: 10px;
	}
	[data-primitive="hover-card-content"] {
		inline-size: 16rem;
	}
	[data-primitive="popover-title"] {
		font: 500 ${UI};
	}
	[data-primitive="tooltip-content"] {
		border: 0;
		border-radius: 8px;
		background: var(--semantic-color-text-primary);
		box-shadow: none;
		color: ${SURFACE};
		padding: 6px 12px;
		font: 400 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}
	[data-primitive="tooltip-content"] [data-primitive="kbd"] {
		background: color-mix(in oklab, ${SURFACE} 20%, transparent);
		color: ${SURFACE};
	}
	${dark(`:is([data-primitive="menu-content"], [data-primitive="menu-sub-content"], [data-primitive="popover-content"], [data-primitive="hover-card-content"])`, `		box-shadow: 0 0 0 1px rgb(255 255 255 / 0.1), 0 16px 40px -12px rgb(0 0 0 / 0.7);`)}
	${MENU_ROWS} {
		border-radius: 6px;
		padding: 4px 8px 4px 6px;
	}
	${MENU_ROWS}:is([data-highlighted], [data-state="open"]) {
		background: ${QUIET};
	}

	[data-primitive="menu-item"][data-variant="danger"][data-highlighted] {
		background: color-mix(in oklab, var(--semantic-color-text-negative) 15%, transparent);
	}
	${MENU_ROWS} {
		gap: 6px;
	}
	[data-primitive="menu-separator"] {
		margin: 4px -4px;
		background: ${text(9)};
	}
	[data-primitive="menu-label"] {
		padding: 4px 6px;
		font: 500 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}
	[data-primitive="menu-shortcut"] {
		font: 400 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
		letter-spacing: 0.1em;
	}

	[data-primitive="field"],
	[data-primitive="radio-group"] {
		gap: 8px;
	}
	[data-primitive="field-legend"] {
		margin-block-end: 6px;
	}
	[data-primitive="field-group"] {
		gap: 20px;
	}
	:is([data-primitive="field-label"], [data-primitive="field-legend"]) {
		font: 500 0.875rem / 1.375 var(--semantic-font-family-ui);
	}
	[data-primitive="field-label"] {
		gap: 8px;
	}
	[data-primitive="field-label"]:has(> [data-primitive="field"]) {
		border-color: ${text(9)};
		border-radius: 10px;
		padding: 10px;
	}
	[data-primitive="field-label"]:has(> [data-primitive="field"]):hover {
		background: color-mix(in oklab, ${QUIET} 50%, transparent);
	}
	[data-primitive="field-label"]:has(> [data-primitive="field"] [data-state="checked"]) {
		border-color: color-mix(in oklab, var(--semantic-color-background-fill-primary) 30%, transparent);
		background: color-mix(in oklab, var(--semantic-color-background-fill-primary) 8%, transparent);
	}
	:is([data-primitive="field-description"], [data-primitive="field-error"]) {
		font: 400 0.875rem / 1.5 var(--semantic-font-family-ui);
	}
	${FIELDS} {
		border: 1px solid ${text(15)};
		border-radius: 10px;
		background: transparent;
		padding: 4px 10px;
		font: 400 ${UI};
		transition: color 150ms, border-color 150ms;
	}
	:is([data-primitive="input"], [data-primitive="select"], [data-primitive="input-group"]:not(:has(> textarea))) {
		block-size: 32px;
	}
	[data-primitive="textarea"] {
		min-block-size: 64px;
		padding-block: 8px;
	}
	${dark(`:is(${FIELDS}, [data-primitive="checkbox"], [data-primitive="radio"])`, `		background-color: ${text(4.5)};`)}
	[data-primitive="input-group"] {
		gap: 6px;
		padding: 0 8px;
	}
	:is([data-primitive="input-group"], ${DARK} [data-primitive="input-group"]) > :is(input, textarea) {
		block-size: auto;
		border: 0;
		border-radius: 0;
		background: transparent;
		padding: 0;
	}
	[data-primitive="input-group-addon"] {
		gap: 8px;
		font: 500 ${UI};
	}
	[data-primitive="input-group-addon"] > [data-primitive="button"][data-variant="ghost"] {
		color: inherit;
		padding-inline: 6px;
		font-size: 0.875rem;
	}
	[data-primitive="input-group-addon"] > [data-primitive="button"][data-size="tiny"] svg {
		inline-size: 14px;
		block-size: 14px;
	}
	[data-primitive="input-group-addon"] > [data-primitive="button"][data-size="tiny"][data-icon-only] {
		padding: 0;
	}
	[data-primitive="input-group-addon"] > [data-primitive="button"][data-size="tiny"][data-icon-only] svg {
		inline-size: 16px;
		block-size: 16px;
	}
	[data-primitive="input-group-addon"][data-align="end"]:has(> button) {
		margin-inline-end: -5px;
	}
	[data-primitive="input-group-addon"][data-align="start"]:has(> button) {
		margin-inline-start: -5px;
	}
	:is([data-primitive="input"], [data-primitive="textarea"], [data-primitive="select"], [data-primitive="checkbox"], [data-primitive="radio"])[aria-invalid="true"],
	[data-primitive="input-group"]:has(> [aria-invalid="true"]) {
		border-color: var(--semantic-color-text-negative);
		outline: 3px solid color-mix(in oklab, var(--semantic-color-text-negative) 20%, transparent);
	}

	:is([data-primitive="checkbox"], [data-primitive="radio"]) {
		inline-size: 16px;
		block-size: 16px;
		border: 1px solid ${text(15)};
		border-radius: 4px;
		background-color: transparent;
		color: var(--semantic-color-text-on-primary-fill);
	}
	[data-primitive="radio"] {
		border-radius: 50%;
	}
	:is([data-primitive="checkbox"], [data-primitive="radio"], ${DARK} [data-primitive="checkbox"], ${DARK} [data-primitive="radio"])[data-state="checked"] {
		border-color: var(--semantic-color-background-fill-primary);
		background-color: var(--semantic-color-background-fill-primary);
	}
	[data-primitive="radio-indicator"] {
		inline-size: 8px;
		block-size: 8px;
	}
	[data-primitive="switch"] {
		--switch-width: 32px;
		--switch-height: 18px;
		border: 1px solid transparent;
		background: ${text(15)};
		padding: 0;
	}
	[data-primitive="switch"][data-size="small"] {
		--switch-width: 24px;
		--switch-height: 14px;
	}
	${dark(`[data-primitive="switch"]`, `		background: ${text(12)};`)}
	:is([data-primitive="switch"], ${DARK} [data-primitive="switch"])[data-state="checked"] {
		background: var(--semantic-color-background-fill-primary);
	}
	[data-primitive="switch-thumb"] {
		background: ${SURFACE};
	}
	${dark(`[data-primitive="switch-thumb"]`, `		background: var(--semantic-color-text-primary);`)}
	${dark(`[data-primitive="switch-thumb"][data-state="checked"]`, `		background: var(--semantic-color-text-on-primary-fill);`)}

	[data-primitive="command"] {
		padding: 4px;
		font: 400 ${UI};
	}
	[data-primitive="command-search"] {
		gap: 8px;
		block-size: 32px;
		margin: 4px 4px 0;
		border: 1px solid ${text(5)};
		border-radius: 10px;
		background: ${text(4.5)};
		padding: 0 8px;
	}
	[data-primitive="command-search"] > svg {
		opacity: 0.5;
	}
	[data-primitive="command-list"] {
		padding: 0;
	}
	[data-primitive="command-group"] {
		padding: 4px;
	}
	[data-primitive="command-group"] [cmdk-group-heading] {
		padding: 6px 8px;
		font: 500 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}
	[data-primitive="command-empty"] {
		color: inherit;
		padding: 24px 0;
	}
	[data-primitive="command-item"] {
		gap: 8px;
		border-radius: 6px;
		padding: 6px 8px;
	}
	[data-primitive="command-item"][data-selected="true"] {
		background: ${QUIET};
	}

	[data-primitive="item-group"] {
		gap: 16px;
	}
	[data-primitive="item-group"]:has(> [data-size="small"]) {
		gap: 8px;
	}
	[data-primitive="item"] {
		gap: 10px;
		border-radius: 10px;
		padding: 10px 12px;
		font: 400 ${UI};
	}
	[data-primitive="item"][data-size="small"] {
		gap: 8px;
		padding: 8px 10px;
	}
	[data-primitive="item"][data-variant="outline"] {
		border-color: ${text(9)};
	}
	[data-primitive="item"][data-variant="muted"] {
		background: color-mix(in oklab, ${QUIET} 50%, transparent);
	}
	:is(a, button)[data-primitive="item"]:hover {
		background: ${QUIET};
	}
	[data-primitive="item-content"] {
		gap: 4px;
	}
	[data-primitive="item"][data-size="small"] > [data-primitive="item-content"] {
		gap: 0;
	}
	[data-primitive="item"]:has([data-primitive="item-description"]) > [data-primitive="item-media"] {
		translate: 0 2px;
	}
	:is([data-primitive="item-media"], [data-primitive="item-actions"]) {
		gap: 8px;
	}
	[data-primitive="item-title"] {
		font: 500 0.875rem / 1.375 var(--semantic-font-family-ui);
	}
	[data-primitive="item-description"] {
		font: 400 0.875rem / 1.5 var(--semantic-font-family-ui);
	}
	[data-primitive="item"][data-size="small"] [data-primitive="item-description"] {
		font-size: 0.75rem;
	}

	:is([data-primitive="card"], [data-primitive="request"]) {
		gap: 16px;
		border-color: ${text(9)};
		border-radius: 14px;
		background: ${RAISED};
		padding: 16px;
		font: 400 ${UI};
	}
	[data-primitive="request"] {
		gap: 12px;
	}
	[data-primitive="card"][data-size="small"] {
		gap: 8px;
		padding: 12px 14px;
	}
	[data-primitive="card"][data-variant="quiet"] {
		background: color-mix(in oklab, ${RAISED} 40%, transparent);
	}
	[data-primitive="card"][data-variant="outline"] {
		border-radius: 10px;
		background: transparent;
	}
	[data-primitive="card"][data-flush] {
		gap: 0;
		padding: 0;
	}
	[data-primitive="card-title"] {
		font: 500 ${UI};
	}
	[data-primitive="request-title"] {
		font: 500 1rem / 1.375 var(--semantic-font-family-ui);
	}
	[data-primitive="request-title"][data-size="small"] {
		font: 500 ${UI};
	}
	[data-primitive="request-header"] {
		font: 400 ${UI};
	}
	:is([data-primitive="card-footer"], [data-primitive="request-footer"], [data-primitive="card-header"], [data-primitive="request-header"]) {
		gap: 8px;
	}
	[data-primitive="request-body"] {
		gap: 12px;
		font: 400 ${UI};
	}
	/* In a dialog the answers stand in the bar every other dialog ends with. */
	[data-primitive="dialog-body"] [data-primitive="request-footer"] {
		margin: 4px -16px -16px;
		border-block-start: 1px solid ${text(9)};
		background: color-mix(in oklab, ${QUIET} 50%, transparent);
		padding: 16px;
	}
	[data-primitive="request-quote"] {
		border-color: ${text(9)};
		border-radius: 8px;
		padding: 12px;
		font: 400 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}
	[data-primitive="request-quote"][data-code] {
		font-family: var(--semantic-font-family-code);
	}
	[data-primitive="request"][data-docked] {
		border-radius: var(--dock-radius, 18px) var(--dock-radius, 18px) 0 0;
		background: ${SURFACE};
		box-shadow: var(--jalco-elev-float);
		padding: 0;
	}
	[data-primitive="request-scroll"] {
		gap: 12px;
		padding: 16px;
	}
	[data-primitive="steps"] {
		gap: 6px;
		font: 400 ${UI};
	}
	[data-primitive="step"] {
		gap: 8px;
	}
	[data-primitive="step-mark"] svg {
		inline-size: 14px;
		block-size: 14px;
	}
	[data-primitive="step-mark"][data-state="waiting"] {
		opacity: 0.7;
	}
	[data-primitive="step"][data-state="current"] > [data-primitive="step-words"] {
		font-weight: 500;
	}

	[data-primitive="rail-group"] {
		padding: 8px;
	}
	[data-primitive="rail-row"] [data-primitive="button"] svg {
		inline-size: 16px;
		block-size: 16px;
	}
	[data-primitive="rail-label"] {
		block-size: 32px;
		color: color-mix(in oklab, currentcolor 70%, transparent);
		padding: 0 8px;
		font: 500 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}
	[data-primitive="rail-row"] {
		gap: 8px;
		block-size: 32px;
		border-radius: 8px;
		padding: 8px;
		font: 400 ${UI};
	}
	[data-primitive="rail-item"]:has([data-primitive="rail-action"]) > [data-primitive="rail-row"] {
		padding-inline-end: 32px;
	}
	[data-primitive="rail-row"][data-size="small"] {
		block-size: 28px;
		font: 400 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}
	:is([data-primitive="rail-row"]:is(:hover, :active, [data-active]), [data-primitive="rail-action"]:hover) {
		background: ${RAIL_ROW};
		color: var(--semantic-color-text-primary);
	}
	[data-primitive="rail-row"][data-active] {
		font-weight: 500;
	}
	[data-primitive="rail-action"] {
		inset-block-start: 6px;
		inline-size: 20px;
		block-size: 20px;
		border-radius: 8px;
	}
	[data-primitive="rail-group"] > [data-primitive="rail-action"] {
		inset-block-start: 14px;
		inset-inline-end: 12px;
	}
	[data-primitive="rail-sub"] {
		gap: 4px;
		margin-inline: 14px;
		border-inline-start: 1px solid ${text(9)};
		padding: 2px 10px;
	}

	[data-primitive="badge"] {
		--tone: var(--semantic-color-text-primary);
		--tone-fill: var(--semantic-color-background-fill-secondary-hover);
		--tone-edge: ${text(9)};
		gap: 4px;
		block-size: 20px;
		border-radius: 26px;
		padding: 2px 8px;
		font: 500 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}
	[data-primitive="alert"] {
		--tone: var(--semantic-color-text-primary);
		--tone-fill: ${RAISED};
		--tone-edge: ${text(9)};
		border-radius: 10px;
		padding: 8px 10px;
		font: 400 ${UI};
	}
	[data-primitive="alert"][data-tone="neutral"] > [data-primitive="alert-description"] {
		color: var(--semantic-color-text-secondary);
	}
	${TONES}
	[data-primitive="empty"] {
		gap: 8px;
		padding: 24px;
		font: 400 ${UI};
	}
	[data-primitive="empty-media"] {
		display: grid;
		place-content: center;
		inline-size: 32px;
		block-size: 32px;
		margin-block-end: 8px;
		border-radius: 10px;
		background: ${QUIET};
		color: var(--semantic-color-text-primary);
	}
	[data-primitive="empty-media"] > svg {
		inline-size: 16px;
		block-size: 16px;
	}
	[data-primitive="empty-title"] {
		font: 500 ${UI};
		letter-spacing: -0.025em;
	}
	[data-primitive="empty-description"] {
		line-height: 1.625;
	}
	[data-primitive="empty-actions"] {
		gap: 10px;
		margin-block-start: 8px;
	}
	[data-primitive="loading"] {
		gap: 8px;
		font: 400 ${UI};
	}
	[data-primitive="skeleton"] {
		border-radius: 8px;
		background: ${QUIET};
	}
	[data-primitive="progress"] {
		block-size: 4px;
		background: ${QUIET};
	}
	[data-primitive="separator"] {
		background: ${text(9)};
	}
	[data-primitive="kbd"] {
		border-radius: 6px;
		background: ${QUIET};
		font: 500 0.75rem / calc(1 / 0.75) var(--semantic-font-family-ui);
	}

	[data-primitive="tabs"] {
		gap: 8px;
	}
	[data-primitive="tabs-content"] {
		font: 400 ${UI};
	}
	[data-primitive="tabs-list"] {
		border-radius: 10px;
		background: ${QUIET};
		padding: 3px;
	}
	[data-primitive="tabs-list"][data-orientation="horizontal"] {
		block-size: 32px;
	}
	[data-primitive="tabs-trigger"] {
		border: 1px solid transparent;
		border-radius: 8px;
		gap: 6px;
		color: ${text(60)};
		padding: 2px 6px;
		font: 500 0.875rem / calc(1.25 / 0.875) var(--semantic-font-family-ui);
		transition: color 150ms, background-color 150ms;
	}
	[data-primitive="tabs-list"][data-orientation="horizontal"] > [data-primitive="tabs-trigger"] {
		block-size: calc(100% - 1px);
	}
	${dark(`[data-primitive="tabs-trigger"]`, `		color: var(--semantic-color-text-secondary);`)}
	:is([data-primitive="tabs-trigger"], ${DARK} [data-primitive="tabs-trigger"]):is(:hover, [data-state="active"]) {
		color: var(--semantic-color-text-primary);
	}
	[data-primitive="tabs-trigger"][data-state="active"] {
		background: ${SURFACE};
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.1);
	}
	${dark(
		`[data-primitive="tabs-trigger"][data-state="active"]`,
		`		border-color: ${text(15)};
		background: ${text(4.5)};
		box-shadow: none;`,
	)}

	@media (pointer: coarse) {
		[data-primitive="dialog-corner"] {
			inset: 0 0 auto auto;
		}
		[data-primitive="rail-item"]:has([data-primitive="rail-action"]) > [data-primitive="rail-row"] {
			padding-inline-end: 44px;
		}
		[data-primitive="rail-action"] {
			inline-size: 44px;
			block-size: 44px;
			inset: 0 0 auto auto;
		}
		[data-primitive="rail-group"] > [data-primitive="rail-action"] {
			inset: 8px 0 auto auto;
		}
		[data-primitive="tabs-list"][data-orientation="horizontal"] {
			block-size: auto;
		}
	}
}
`;
}
