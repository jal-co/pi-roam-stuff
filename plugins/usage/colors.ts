// A provider's own colour, and shades of it for its models. What has no known colour takes one of the theme's.
import type { UsageModelSeries } from "./contract.ts";
import { routeOf } from "./numbers.ts";

const theme = (step: number) => `var(--semantic-color-background-fill-data-viz-${step}, AccentColor)`;
const mixed = (color: string, share: number) => `color-mix(in oklab, ${color} ${share}%, var(--semantic-color-background-surface, Canvas))`;

/** What a token was: read from the cache, written to it, new to the model, or its answer. */
export const TYPE_COLORS = {
	cacheRead: mixed(theme(200), 84),
	cacheWrite: mixed(theme(100), 60),
	input: mixed(theme(300), 84),
	output: mixed(theme(500), 84),
} as const;

/** The colours of the logos. OpenAI's is drawn in the text's, as on Subscriptions' bars. */
const BRANDS = new Map([
	["anthropic", "#D97757"],
	["openai", "var(--foreground)"],
	["google", "#4285F4"],
	["github-copilot", "#8957E5"],
	["radius", "var(--semantic-color-logo-symbol-4)"],
]);
const OTHERS = [theme(500), theme(200), theme(400), theme(300), theme(700), theme(600)] as const;

/** The company behind a provider: a pool of Claude accounts is Anthropic's. */
function makerOf(provider: string): string {
	const name = provider.toLowerCase();
	if (/anthropic|claude/.test(name)) return "anthropic";
	if (/openai|codex/.test(name)) return "openai";
	if (/google|gemini|vertex/.test(name)) return "google";
	return name;
}

const sumBy = (series: readonly UsageModelSeries[], keyOf: (each: UsageModelSeries) => string) => {
	const sums = new Map<string, number>();
	for (const each of series) sums.set(keyOf(each), (sums.get(keyOf(each)) ?? 0) + each.total);
	return sums;
};

/** Every model's colour, and the models in the order they stack: by maker, provider and model, the largest first. */
export function assignRouteColors(series: readonly UsageModelSeries[]): {
	readonly colors: ReadonlyMap<string, string>;
	readonly orderedSeries: readonly UsageModelSeries[];
} {
	const makerFor = (each: UsageModelSeries) => makerOf(each.provider);
	const makers = sumBy(series, makerFor);
	const providers = sumBy(series, (each) => each.provider);
	const larger = (sums: ReadonlyMap<string, number>, a: string, b: string) =>
		(sums.get(b) ?? 0) - (sums.get(a) ?? 0) || a.localeCompare(b);
	const orderedSeries = [...series].sort(
		(a, b) =>
			larger(makers, makerFor(a), makerFor(b)) ||
			larger(providers, a.provider, b.provider) ||
			b.total - a.total ||
			a.model.localeCompare(b.model),
	);
	// By name, so that a day's counts don't move a colour to another provider.
	const others = [...makers.keys()].filter((maker) => !BRANDS.has(maker)).sort();
	const colors = new Map<string, string>();
	for (const maker of makers.keys()) {
		const base = BRANDS.get(maker) ?? OTHERS[others.indexOf(maker) % OTHERS.length]!;
		const routes = orderedSeries.filter((each) => makerFor(each) === maker);
		const step = Math.min(30, 55 / Math.max(routes.length - 1, 1));
		routes.forEach((each, rank) => {
			colors.set(routeOf(each), rank === 0 ? base : mixed(base, Math.round(100 - rank * step)));
		});
	}
	return { colors, orderedSeries };
}
