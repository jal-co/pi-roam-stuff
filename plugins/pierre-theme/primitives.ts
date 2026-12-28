// The shared parts of `jalco.primitives` (buttons, dialogs, menus, tabs) in the kit's look, for every plugin that draws
// with them. Where they stand and how they behave is theirs. Without that plugin these rules match nothing.

const text = (percent: number, on = "transparent") => `color-mix(in srgb, var(--semantic-color-text-primary) ${percent}%, ${on})`;
const SURFACE = "var(--semantic-color-background-surface)";
const RAISED = text(6, SURFACE);
const QUIET = text(8, SURFACE);
const DARK = `:root[data-color-scheme="dark"]`;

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
		font: 500 0.875rem / 1.25rem var(--semantic-font-family-ui);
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
	[data-primitive="button"][data-variant="danger"] {
		--fill: color-mix(in oklab, var(--semantic-color-text-negative) 10%, transparent);
		--fill-hover: color-mix(in oklab, var(--semantic-color-text-negative) 20%, transparent);
		--fill-active: var(--fill-hover);
		color: var(--semantic-color-text-negative);
	}
	${DARK} [data-primitive="button"][data-variant="outline"] {
		--fill: ${text(4.5)};
		--fill-hover: ${text(7.5)};
		border-color: ${text(15)};
	}
	${DARK} [data-primitive="button"][data-variant="ghost"] {
		--fill-hover: color-mix(in oklab, ${QUIET} 50%, transparent);
	}
	${DARK} [data-primitive="button"][data-variant="danger"] {
		--fill: color-mix(in oklab, var(--semantic-color-text-negative) 20%, transparent);
		--fill-hover: color-mix(in oklab, var(--semantic-color-text-negative) 30%, transparent);
	}
	[data-primitive="button"]:active:not([aria-haspopup]) {
		translate: 0 1px;
	}
	:is([data-primitive="button"], [data-primitive="tabs-trigger"]):focus-visible {
		border-color: var(--semantic-color-focus-ring);
		outline: 3px solid color-mix(in oklab, var(--semantic-color-focus-ring) 50%, transparent);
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
		font: 400 0.875rem / 1.25rem var(--semantic-font-family-ui);
		animation-duration: 100ms;
	}
	[data-primitive="dialog-header"] {
		gap: 8px;
		padding: 16px;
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

	[data-primitive="menu-content"] {
		min-inline-size: max(var(--menu-trigger-width), 8rem);
		border: 0;
		border-radius: 10px;
		background: ${RAISED};
		box-shadow: 0 0 0 1px rgb(0 0 0 / 0.07), 0 2px 6px -2px rgb(0 0 0 / 0.08), 0 12px 32px -12px rgb(0 0 0 / 0.18);
		padding: 4px;
		font: 400 0.875rem / 1.25rem var(--semantic-font-family-ui);
	}
	${DARK} [data-primitive="menu-content"] {
		box-shadow: 0 0 0 1px rgb(255 255 255 / 0.1), 0 16px 40px -12px rgb(0 0 0 / 0.7);
	}
	:is([data-primitive="menu-item"], [data-primitive="menu-radio-item"]) {
		border-radius: 6px;
		padding: 4px 8px 4px 6px;
	}
	:is([data-primitive="menu-item"], [data-primitive="menu-radio-item"])[data-highlighted] {
		background: ${QUIET};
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
		color: ${text(60)};
		padding: 2px 6px;
		font: 500 0.875rem / 1.25rem var(--semantic-font-family-ui);
		transition: color 150ms, background-color 150ms;
	}
	[data-primitive="tabs-list"][data-orientation="horizontal"] > [data-primitive="tabs-trigger"] {
		block-size: calc(100% - 1px);
	}
	${DARK} [data-primitive="tabs-trigger"] {
		color: var(--semantic-color-text-secondary);
	}
	:is([data-primitive="tabs-trigger"], ${DARK} [data-primitive="tabs-trigger"]):is(:hover, [data-state="active"]) {
		color: var(--semantic-color-text-primary);
	}
	[data-primitive="tabs-trigger"][data-state="active"] {
		background: ${SURFACE};
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.1);
	}
	${DARK} [data-primitive="tabs-trigger"][data-state="active"] {
		border-color: ${text(15)};
		background: ${text(4.5)};
		box-shadow: none;
	}

	@media (pointer: coarse) {
		[data-primitive="tabs-list"][data-orientation="horizontal"] {
			block-size: auto;
		}
	}
}
`;
}
