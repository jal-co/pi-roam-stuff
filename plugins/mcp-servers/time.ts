const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "short" });

/** "2 min. ago", by the largest unit that fits. */
export function ago(then: number, now: number): string {
	const minutes = Math.round((now - then) / 60_000);
	if (minutes < 1) return "just now";
	if (minutes < 60) return RELATIVE.format(-minutes, "minute");
	const hours = Math.round(minutes / 60);
	return hours < 24 ? RELATIVE.format(-hours, "hour") : RELATIVE.format(-Math.round(hours / 24), "day");
}
