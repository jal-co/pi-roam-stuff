// The small marks the list, the pane and their tabs share.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { Children, type ReactNode, useState } from "react";
import type { PullRequestInfo, Review } from "./contract.ts";
import { pictured } from "./html.tsx";
import { cn } from "./cn.ts";
import { CircleCheckIcon, CircleDashedIcon, CircleSlashIcon, CircleXIcon, GitMergeIcon, GitPullRequestClosedIcon, GitPullRequestDraftIcon, GitPullRequestIcon, MessageSquareIcon } from "./drawn/icons.js";
import { Badge, Spinner } from "./primitives.web.ts";
import type { Actor, Label, Run } from "./pulls.ts";

/** Someone's picture, or their first letter where there is none. An app's is a square, as on GitHub. */
export function Avatar({
	actor,
	className = "size-4",
}: {
	readonly actor: Pick<Actor, "login" | "avatar" | "bot">;
	readonly className?: string;
}) {
	const [failed, setFailed] = useState<string | null>(null);
	const layout = cn("shrink-0 bg-muted", actor.bot ? "rounded-[25%]" : "rounded-full", className);
	return pictured(actor.avatar) && actor.avatar !== failed ? (
		<img
			alt=""
			className={cn(layout, "object-cover")}
			loading="lazy"
			onError={() => setFailed(actor.avatar)}
			src={actor.avatar}
		/>
	) : (
		<span
			aria-hidden
			className={cn(layout, "inline-flex items-center justify-center text-[9px] font-medium text-muted-foreground")}
		>
			{[...actor.login][0]?.toUpperCase()}
		</span>
	);
}

/** Who wrote it: picture, name, and `bot` for an app. */
export function Who({ actor, className }: { readonly actor: Actor; readonly className?: string }) {
	return (
		<span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
			<Avatar actor={actor} />
			<span className="truncate font-medium text-foreground">{actor.login}</span>
			{actor.bot && <SmallBadge>bot</SmallBadge>}
		</span>
	);
}

/** A quiet word beside a name. */
export function SmallBadge({ children }: { readonly children: string }) {
	return (
		<Badge className="h-4 px-1.5 text-[10px] text-muted-foreground" variant="outline">
			{children}
		</Badge>
	);
}

/** Pictures laid over each other, five and a count. */
export function Faces({ actors, label }: { readonly actors: readonly Actor[]; readonly label: string }) {
	if (actors.length === 0) return null;
	const names = `${label}: ${actors.map((each) => each.login).join(", ")}`;
	return (
		<span aria-label={names} className="flex items-center -space-x-1" role="img" title={names}>
			{actors.slice(0, 5).map((actor) => (
				<Avatar actor={actor} className="size-5 ring-2 ring-background" key={actor.login} />
			))}
			{actors.length > 5 && (
				<span className="pl-2 text-xs text-muted-foreground tabular-nums">+{actors.length - 5}</span>
			)}
		</span>
	);
}

export const STATES = {
	open: [GitPullRequestIcon, "Open", "text-success"],
	draft: [GitPullRequestDraftIcon, "Draft", "text-muted-foreground"],
	merged: [GitMergeIcon, "Merged", "text-[light-dark(#8250df,#ab9df2)]"],
	closed: [GitPullRequestClosedIcon, "Closed", "text-destructive"],
} as const satisfies Record<PullRequestInfo["state"], readonly unknown[]>;

export function StateGlyph({
	state,
	className,
}: {
	readonly state: PullRequestInfo["state"];
	readonly className?: string;
}) {
	const [Icon, label, tone] = STATES[state];
	return <Icon aria-label={label} className={cn("size-4 shrink-0", tone, className)} role="img" />;
}

export const VERDICTS = {
	approved: [CircleCheckIcon, "Approved", "text-success"],
	changesRequested: [CircleXIcon, "Changes requested", "text-destructive"],
	dismissed: [CircleDashedIcon, "Dismissed", "text-muted-foreground"],
	commented: [MessageSquareIcon, "Commented", "text-muted-foreground"],
} as const satisfies Record<Review["state"], readonly unknown[]>;

const RUNS = {
	pass: [CircleCheckIcon, "text-success"],
	fail: [CircleXIcon, "text-destructive"],
	skipped: [CircleSlashIcon, "text-muted-foreground"],
} as const;

export const RUN_WORDS = { pass: "Passed", fail: "Failed", running: "Running", skipped: "Skipped" } as const;

export function RunMark({ state, className }: { readonly state: Run["state"]; readonly className?: string }) {
	if (state === "running") return <Spinner aria-hidden className={cn("size-3.5 shrink-0 text-warning", className)} />;
	const [Icon, tone] = RUNS[state];
	return <Icon aria-hidden className={cn("size-3.5 shrink-0", tone, className)} />;
}

export function DiffStat({
	additions,
	deletions,
	className = "inline-flex items-baseline",
}: {
	readonly additions: number;
	readonly deletions: number;
	readonly className?: string;
}) {
	return (
		<span className={cn("shrink-0 gap-1 font-mono tabular-nums", className)}>
			<span className="text-success">+{additions.toLocaleString()}</span>
			<span className="text-destructive">-{deletions.toLocaleString()}</span>
		</span>
	);
}

export function LabelChip({ label }: { readonly label: Label }) {
	const color = /^[0-9a-f]{6}$/i.test(label.color) ? `#${label.color}` : "var(--muted-foreground)";
	return (
		<Badge
			className="h-[18px] max-w-40 px-1.5 text-[11px] font-normal"
			style={{
				background: `color-mix(in srgb, ${color} 18%, transparent)`,
				color: `color-mix(in oklab, ${color} 30%, var(--foreground))`,
			}}
			title={label.name}
		>
			<span className="truncate">{label.name}</span>
		</Badge>
	);
}

/** Short facts in a line, a hairline between them. */
export function Facts({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
	return (
		<span className={cn("flex min-w-0 items-center gap-2", className)}>
			{Children.toArray(children).map((each, at) => (
				<span className={cn("flex min-w-0 items-center gap-2", at > 0 && "border-l border-border pl-2")} key={at}>
					{each}
				</span>
			))}
		</span>
	);
}

export function When({ at, className }: { readonly at: EpochMs; readonly className?: string }) {
	return (
		<TimeAgo
			at={at}
			className={cn("shrink-0 whitespace-nowrap tabular-nums", className)}
			title={new Date(at).toLocaleString()}
		/>
	);
}
