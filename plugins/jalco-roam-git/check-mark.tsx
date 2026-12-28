// The checks' marks, one look for the pane, the chip and the command menu's rows.
import { cn } from "./cn.ts";
import { CheckIcon, CircleDashedIcon, ClockIcon, XIcon } from "./drawn/icons.js";

export type Mark = "pass" | "fail" | "running" | "skipped";

const LOOKS = {
	pass: [CheckIcon, "text-success"],
	fail: [XIcon, "text-destructive"],
	running: [ClockIcon, "text-warning"],
	skipped: [CircleDashedIcon, "text-muted-foreground"],
} as const;

export function CheckMark({ mark, className }: { readonly mark: Mark; readonly className?: string }) {
	const [Icon, tone] = LOOKS[mark];
	return <Icon aria-hidden className={cn("size-3.5 shrink-0", tone, className)} />;
}
