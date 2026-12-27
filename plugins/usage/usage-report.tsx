// The counts as T3 Code's usage page lays them out: one large figure beside its chart, the totals, and a breakdown.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useMemo, useState } from "react";
import { Breakdown } from "./breakdown.tsx";
import { assignRouteColors, TYPE_COLORS } from "./colors.ts";
import type { CacheRebillEvent, UsageReport } from "./contract.ts";
import type { UsageMetric } from "./contract.web.ts";
import { DayChart } from "./day-chart.tsx";
import { Button, cn, Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "./kit/kit.js";
import { messages } from "./messages.ts";
import { cost, dayLabel, exact, percent, routeOf, scaleFor, shareOf, tokens, when } from "./numbers.ts";

const MISSES_SHOWN = 10;
const TYPES = ["cacheRead", "cacheWrite", "input", "output"] as const;
const PROMPT_TYPES = ["cacheRead", "cacheWrite", "input"] as const;
const NAMES = { cacheRead: "cacheRead", cacheWrite: "cacheWrite", input: "newInput", output: "output" } as const;

export function UsageReportView({ report, metric }: { readonly report: UsageReport; readonly metric: UsageMetric }) {
	const { t } = useMessages(messages);
	if (report.totals.batches === 0)
		return (
			<Empty data-usage-empty="">
				<EmptyHeader>
					<EmptyTitle>{t("emptyTitle")}</EmptyTitle>
					<EmptyDescription>{t("emptyNote")}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	return (
		<div className="@container flex flex-col gap-3">
			<Overview key={report.windowDays} metric={metric} report={report} />
			<Totals metric={metric} report={report} />
			<div className="grid grid-cols-1 gap-3 @3xl:grid-cols-2">
				<TypesCard report={report} />
				<CacheCard key={`cache-${report.windowDays}`} report={report} />
			</div>
			<Breakdown metric={metric} report={report} />
			<MissesSection misses={report.cacheRebills} />
			<p className="pt-3 text-xs text-muted-foreground">{t("footnote")}</p>
		</div>
	);
}

function Card({ name, label, className, children }: { readonly name: string; readonly label: string; readonly className?: string; readonly children: ReactNode }) {
	return (
		<section
			aria-label={label}
			className={cn("flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground", className)}
			data-usage-section={name}
		>
			{children}
		</section>
	);
}

/** The large figure and its share by provider, for the whole time or the day in hand, beside the chart. */
function Overview({ report, metric }: { readonly report: UsageReport; readonly metric: UsageMetric }) {
	const { t } = useMessages(messages);
	const [day, setDay] = useState<number>();
	const { colors, orderedSeries } = useMemo(() => assignRouteColors(report.series), [report.series]);
	const byCost = metric === "cost";
	const lines = useMemo(
		() => scaleFor(Math.max(...report.days.map((each) => (byCost ? each.cost : each.total)))),
		[report.days, byCost],
	);
	const picked = day === undefined ? undefined : report.days[day];
	const shown = picked ?? report.totals;
	const providers = useMemo(() => {
		const found = new Map<string, { color: string; tokens: number; cost: number }>();
		for (const route of orderedSeries) {
			const each = found.get(route.provider) ?? { color: colors.get(routeOf(route)) ?? "", tokens: 0, cost: 0 };
			each.tokens += day === undefined ? route.total : (route.dailyTokens[day] ?? 0);
			each.cost += day === undefined ? route.cost : (route.dailyCost[day] ?? 0);
			found.set(route.provider, each);
		}
		return [...found].map(([name, each]) => ({ name, ...each })).sort((a, b) => b[metric] - a[metric]);
	}, [colors, day, metric, orderedSeries]);
	return (
		<Card className="@3xl:flex-row @3xl:gap-8" label={t(byCost ? "costTitle" : "tokensTitle")} name="tokens">
			<div className="flex min-w-0 flex-col gap-5 @3xl:w-60 @3xl:shrink-0">
				<div className="flex flex-col gap-1">
					<h3 className="text-xs font-normal text-muted-foreground">
						{picked
							? t(byCost ? "costOn" : "tokensOn", dayLabel(picked.day))
							: t(byCost ? "cost" : "totalTokens")}
					</h3>
					<p className="text-3xl font-semibold tabular-nums" data-usage-total="">
						{byCost ? cost(shown.cost) : tokens(shown.total)}
					</p>
					<p className="text-xs text-muted-foreground tabular-nums">
						{byCost ? t("tokenCount", tokens(shown.total)) : t("estimated", cost(shown.cost))}
					</p>
				</div>
				<ul className="flex flex-col gap-3">
					{providers.map((each) => (
						<li className="flex flex-col gap-0.5 tabular-nums" data-usage-provider={each.name} key={each.name}>
							<span className="flex items-center gap-2">
								<span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: each.color }} />
								<span className="min-w-0 flex-1 truncate">{each.name}</span>
								<span className="font-medium">{byCost ? cost(each.cost) : tokens(each.tokens)}</span>
							</span>
							<span className="ps-4 text-xs text-muted-foreground">
								{t(
									"shareOf",
									shareOf(each[metric], byCost ? shown.cost : shown.total),
									byCost ? t("tokenCount", tokens(each.tokens)) : cost(each.cost),
								)}
							</span>
						</li>
					))}
				</ul>
			</div>
			<div className="min-w-0 flex-1">
				<DayChart
					day={day}
					days={report.days}
					describe={(index) => {
						const each = report.days[index]!;
						return `${dayLabel(each.day)}: ${t("tokenCount", exact(each.total))}, ${cost(each.cost)}`;
					}}
					lineLabel={byCost ? (amount) => (Number.isInteger(amount) ? `$${tokens(amount)}` : cost(amount)) : tokens}
					lines={lines}
					name={t(byCost ? "costByDay" : "tokensByDay")}
					onDay={setDay}
					parts={orderedSeries.map((route) => ({
						key: routeOf(route),
						color: colors.get(routeOf(route)) ?? "",
						amounts: byCost ? route.dailyCost : route.dailyTokens,
					}))}
				/>
			</div>
		</Card>
	);
}

function Totals({ report: { totals, days }, metric }: { readonly report: UsageReport; readonly metric: UsageMetric }) {
	const { t } = useMessages(messages);
	const active = days.filter((each) => each.batches > 0).length;
	const facts: readonly (readonly [string, string])[] = [
		[t("outputTokens"), tokens(totals.output)],
		[t("inputTokens"), tokens(totals.promptTokens)],
		[t("inputFromCache"), percent(totals.hitRatePercent)],
		[t("perDay"), metric === "cost" ? cost(totals.cost / active) : tokens(totals.total / active)],
	];
	return (
		<dl className="grid grid-cols-2 gap-3 @xl:grid-cols-4" data-usage-section="totals">
			{facts.map(([label, value]) => (
				<div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-card px-4 py-3 text-card-foreground" data-usage-fact={label} key={label}>
					<dt className="truncate text-xs text-muted-foreground">{label}</dt>
					<dd className="text-lg font-medium tabular-nums">{value}</dd>
				</div>
			))}
		</dl>
	);
}

function Swatch({ color }: { readonly color: string }) {
	return <span aria-hidden="true" className="size-2.5 shrink-0 rounded-xs" style={{ background: color }} />;
}

function TypesCard({ report: { totals } }: { readonly report: UsageReport }) {
	const { t } = useMessages(messages);
	const all = TYPES.reduce((sum, type) => sum + totals[type], 0);
	const shown = TYPES.filter((type) => totals[type] > 0);
	return (
		<Card label={t("typesTitle")} name="types">
			<h3 className="text-sm font-medium">{t("typesTitle")}</h3>
			<div aria-hidden="true" className="flex h-2 gap-0.5">
				{shown.map((type) => (
					<span
						className="min-w-1 rounded-xs first:rounded-s-full last:rounded-e-full"
						key={type}
						style={{ background: TYPE_COLORS[type], flex: `${(100 * totals[type]) / all} 1 0` }}
					/>
				))}
			</div>
			<ul className="flex flex-col gap-2 tabular-nums">
				{TYPES.map((type) => (
					<li className="flex items-center gap-2" key={type}>
						<Swatch color={TYPE_COLORS[type]} />
						<span className="min-w-0 flex-1 truncate text-muted-foreground">{t(NAMES[type])}</span>
						<span>{tokens(totals[type])}</span>
						<span className="w-14 text-end text-muted-foreground">{shareOf(totals[type], all)}</span>
					</li>
				))}
			</ul>
		</Card>
	);
}

function CacheCard({ report }: { readonly report: UsageReport }) {
	const { t } = useMessages(messages);
	const [day, setDay] = useState<number>();
	const picked = day === undefined ? undefined : report.days[day];
	const shown = picked ?? report.totals;
	return (
		<Card label={t("cacheTitle")} name="cache">
			<header className="flex flex-col gap-0.5">
				<h3 className="text-sm font-medium">{picked ? t("cacheOn", dayLabel(picked.day)) : t("cacheTitle")}</h3>
				<p className="text-muted-foreground tabular-nums">
					<span data-usage-hit-rate="">{t("cachedShare", percent(shown.hitRatePercent))}</span>,{" "}
					{t("cachedOf", tokens(shown.cacheRead), tokens(shown.promptTokens))}
				</p>
			</header>
			<DayChart
				day={day}
				days={report.days}
				describe={(index) => {
					const each = report.days[index]!;
					return `${dayLabel(each.day)}: ${t("cachedShare", percent(each.hitRatePercent))}`;
				}}
				lineLabel={(share) => `${share}%`}
				lines={[0, 50, 100]}
				name={t("cacheByDay")}
				onDay={setDay}
				parts={PROMPT_TYPES.map((type) => ({
					key: type,
					color: TYPE_COLORS[type],
					amounts: report.days.map((each) => (each.promptTokens > 0 ? (100 * each[type]) / each.promptTokens : 0)),
				}))}
			/>
			<ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
				{PROMPT_TYPES.map((type) => (
					<li className="flex items-center gap-1.5" key={type}>
						<Swatch color={TYPE_COLORS[type]} />
						{t(NAMES[type])}
					</li>
				))}
			</ul>
		</Card>
	);
}
function MissesSection({ misses }: { readonly misses: readonly CacheRebillEvent[] }) {
	const { t } = useMessages(messages);
	const [all, setAll] = useState(false);
	const shown = all ? misses : misses.slice(0, MISSES_SHOWN);
	return (
		<section aria-label={t("missesTitle")} className="flex flex-col gap-3 pt-5" data-usage-section="misses">
			<header className="flex flex-col gap-0.5">
				<h3 className="text-sm font-medium">{t("missesTitle")}</h3>
				<p className="text-muted-foreground">{misses.length === 0 ? t("missesNone") : t("missesNote")}</p>
			</header>
			{shown.length > 0 ? (
				<ul className="flex flex-col gap-3">
					{shown.map((miss) => (
						<li
							className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 tabular-nums"
							data-usage-miss={miss.id}
							key={miss.id}
						>
							<span className="truncate" title={routeOf(miss)}>
								{miss.model}
							</span>
							<span className="text-end">
								{miss.estimatedExtraCost > 0 ? t("extraCost", cost(miss.estimatedExtraCost)) : null}
							</span>
							<span className="truncate text-xs text-muted-foreground">{when(miss.timestamp)}</span>
							<span className="text-end text-xs text-muted-foreground">
								{t("sentAgain", tokens(miss.reBilledTokens), tokens(miss.prevPromptTokens))}
							</span>
						</li>
					))}
				</ul>
			) : null}
			{shown.length < misses.length ? (
				<Button className="self-start" onClick={() => setAll(true)} size="sm" variant="outline">
					{t("showAll", misses.length)}
				</Button>
			) : null}
		</section>
	);
}
