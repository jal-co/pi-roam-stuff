import { oneOf, type Static } from "@earendil-works/pi-roam/v1";
import { plugin } from "@earendil-works/pi-roam/v1/web";
import { type UsageWindowDays, UsageWindowDaysSchema } from "./contract.ts";

const usageWeb = plugin("jalco.usage");

export const UsageWindowSlot = usageWeb.pageSlot<UsageWindowDays>("window", {
	initial: 7,
	stored: { version: 1, schema: UsageWindowDaysSchema },
});

const UsageMetric = oneOf("tokens", "cost");
/** What the page counts by. */
export type UsageMetric = Static<typeof UsageMetric>;

export const UsageMetricSlot = usageWeb.pageSlot<UsageMetric>("metric", {
	initial: "tokens",
	stored: { version: 1, schema: UsageMetric },
});
