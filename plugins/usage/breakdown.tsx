// The counts again as rows: a model, opened for its parts, or a day.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { assignRouteColors } from "./colors.ts";
import type { UsageModelSeries, UsageReport } from "./contract.ts";
import type { UsageMetric } from "./contract.web.ts";
import {
	Button,
	ChevronRightIcon,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	Tabs,
	TabsList,
	TabsTrigger,
} from "./kit/kit.js";
import { messages } from "./messages.ts";
import { cost, dayLabel, exact, percent, routeOf, shareOf, tokens } from "./numbers.ts";

const COST = "w-18 shrink-0 text-end";
const SHARE = "hidden w-12 shrink-0 text-end @lg:block";
const COUNT = "w-16 shrink-0 text-end";

export function Breakdown({ report, metric }: { readonly report: UsageReport; readonly metric: UsageMetric }) {
	const { t } = useMessages(messages);
	const [by, setBy] = useState<"model" | "day">("model");
	return (
		<section aria-label={t("breakdownTitle")} className="flex flex-col gap-2 pt-5" data-usage-section="breakdown">
			<header className="flex items-center justify-between gap-2">
				<h3 className="text-sm font-medium">{t("breakdownTitle")}</h3>
				<Tabs onValueChange={(next: string) => setBy(next === "day" ? "day" : "model")} value={by}>
					<TabsList aria-label={t("breakdownTitle")}>
						<TabsTrigger value="model">{t("byModel")}</TabsTrigger>
						<TabsTrigger data-usage-by="day" value="day">
							{t("byDay")}
						</TabsTrigger>
					</TabsList>
				</Tabs>
			</header>
			{by === "model" ? <Models metric={metric} report={report} /> : <Days report={report} />}
		</section>
	);
}

function Models({ report, metric }: { readonly report: UsageReport; readonly metric: UsageMetric }) {
	const { t } = useMessages(messages);
	const { colors } = useMemo(() => assignRouteColors(report.series), [report.series]);
	const amountOf = (route: UsageModelSeries) => (metric === "cost" ? route.cost : route.total);
	const routes = [...report.series].sort((a, b) => amountOf(b) - amountOf(a));
	const most = Math.max(...routes.map(amountOf));
	const all = metric === "cost" ? report.totals.cost : report.totals.total;
	return (
		<div>
			<div aria-hidden="true" className="flex items-center gap-3 border-b py-2 pe-8 ps-2 text-xs text-muted-foreground">
				<span className="flex-1">{t("model")}</span>
				<span className={COST}>{t("costTitle")}</span>
				<span className={SHARE}>{t("share")}</span>
				<span className={COUNT}>{t("tokensTitle")}</span>
			</div>
			<ul>
				{routes.map((route) => (
					<ModelRow
						bar={most > 0 ? amountOf(route) / most : 0}
						color={colors.get(routeOf(route)) ?? ""}
						key={routeOf(route)}
						route={route}
						share={shareOf(amountOf(route), all)}
					/>
				))}
			</ul>
		</div>
	);
}

function ModelRow({
	route,
	color,
	bar,
	share,
}: {
	readonly route: UsageModelSeries;
	readonly color: string;
	/** Its length beside the largest model's, from 0 to 1. */
	readonly bar: number;
	readonly share: string;
}) {
	const { t } = useMessages(messages);
	const key = routeOf(route);
	const facts: readonly (readonly [string, string])[] = [
		[t("newInput"), exact(route.input)],
		[t("cacheRead"), exact(route.cacheRead)],
		[t("cacheWrite"), exact(route.cacheWrite)],
		[t("output"), exact(route.output)],
		[t("inputFromCache"), percent(route.hitRatePercent)],
	];
	return (
		<li className="border-b last:border-b-0" data-usage-route={key}>
			<Collapsible>
				<CollapsibleTrigger asChild>
					<Button className="group h-auto w-full gap-3 rounded-none px-2 py-2.5 font-normal tabular-nums" variant="ghost">
						<span className="flex min-w-0 flex-1 flex-col gap-1.5 text-start">
							<span className="flex min-w-0 flex-col @lg:flex-row @lg:gap-2">
								<span className="min-w-0 truncate" title={key}>
									{route.model}
								</span>
								<span className="min-w-0 truncate text-muted-foreground max-@lg:text-xs @lg:shrink-[99]">{route.provider}</span>
							</span>
							<span aria-hidden="true" className="h-0.5 w-full max-w-48">
								<span className="block h-full rounded-full" style={{ background: color, width: `max(0.25rem, ${100 * bar}%)` }} />
							</span>
						</span>
						<span className={COST}>{cost(route.cost)}</span>
						<span className={`${SHARE} text-muted-foreground`}>{share}</span>
						<span className={COUNT}>{tokens(route.total)}</span>
						<ChevronRightIcon className="-me-1 text-muted-foreground transition-transform group-data-[state=open]:rotate-90" />
					</Button>
				</CollapsibleTrigger>
				<CollapsibleContent>
					<dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 ps-2 pe-8 pt-0.5 pb-3 text-muted-foreground tabular-nums select-text">
						{facts.map(([label, value]) => (
							<div className="col-span-full grid grid-cols-subgrid" key={label}>
								<dt>{label}</dt>
								<dd className="text-end text-foreground">{value}</dd>
							</div>
						))}
					</dl>
				</CollapsibleContent>
			</Collapsible>
		</li>
	);
}

function Days({ report }: { readonly report: UsageReport }) {
	const { t } = useMessages(messages);
	const cells = "py-2 font-normal";
	return (
		<table className="w-full tabular-nums select-text">
			<thead>
				<tr className="border-b text-xs text-muted-foreground">
					<th className={`${cells} ps-2 text-start`}>{t("day")}</th>
					<th className={`${cells} hidden text-end @lg:table-cell`}>{t("cacheRead")}</th>
					<th className={`${cells} hidden text-end @lg:table-cell`}>{t("newInput")}</th>
					<th className={`${cells} text-end`}>{t("output")}</th>
					<th className={`${cells} text-end`}>{t("costTitle")}</th>
					<th className={`${cells} pe-2 text-end`}>{t("tokensTitle")}</th>
				</tr>
			</thead>
			<tbody>
				{report.days.toReversed().map((each) => (
					<tr className="border-b last:border-b-0" data-usage-day-row={each.day} key={each.day}>
						<th className={`${cells} ps-2 text-start`} scope="row">
							{dayLabel(each.day)}
						</th>
						<td className="hidden text-end text-muted-foreground @lg:table-cell">{tokens(each.cacheRead)}</td>
						<td className="hidden text-end text-muted-foreground @lg:table-cell">{tokens(each.input)}</td>
						<td className="text-end text-muted-foreground">{tokens(each.output)}</td>
						<td className="text-end">{cost(each.cost)}</td>
						<td className="pe-2 text-end">{tokens(each.total)}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
