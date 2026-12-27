// What a person can do to a pull request: approve, merge, and the rest in a menu; and the composer for a comment or a
// review. Whatever changes something on GitHub for others asks for a second press.

import { usePageSlot, usePopup } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useEffect, useState } from "react";
import {
	Button,
	CheckIcon,
	ChevronDownIcon,
	cn,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
	GitMergeIcon,
	Menu,
	MessageSquareIcon,
	MoreHorizontalIcon,
	Popover,
	PopoverContent,
	PopoverTrigger,
	Spinner,
	Tabs,
	TabsList,
	TabsTrigger,
} from "./kit/kit.js";
import { type PullShown, Words } from "./pull-talk.tsx";
import type { Act, MergeMethod } from "./pulls.ts";
import { keyOf, NotesSlot, WordsSlot } from "./pulls-data.ts";
import { blocked, reviewersOf } from "./talk.ts";

const METHODS: Record<MergeMethod, string> = {
	squash: "Squash and merge",
	merge: "Merge commit",
	rebase: "Rebase and merge",
};

/** How long a first press stays armed. */
const ARMED_MS = 4_000;

/** A button which asks once more, in place. */
function Twice({
	icon,
	label,
	again,
	busy,
	disabled,
	onPress,
	variant = "default",
	title,
}: {
	readonly icon: ReactNode;
	readonly label: string;
	readonly again: string;
	readonly busy: boolean;
	readonly disabled: boolean;
	readonly onPress: () => void;
	readonly variant?: "default" | "outline";
	readonly title?: string | undefined;
}) {
	const [armed, setArmed] = useState(false);
	useEffect(() => {
		if (!armed) return;
		const timer = setTimeout(() => setArmed(false), ARMED_MS);
		return () => clearTimeout(timer);
	}, [armed]);
	// Something else may be asked for now than when it was armed.
	useEffect(() => setArmed(false), [label, disabled]);
	return (
		<Button
			disabled={disabled}
			onBlur={() => setArmed(false)}
			onClick={() => {
				setArmed(!armed);
				if (armed) onPress();
			}}
			size="sm"
			title={title}
			variant={variant}
		>
			{busy ? <Spinner /> : armed ? <CheckIcon /> : icon}
			<span aria-live="polite">{armed ? again : label}</span>
		</Button>
	);
}

export function Actions({ pull, doing }: PullShown) {
	const [chosen, setChosen] = useState<MergeMethod>();
	const [asking, setAsking] = useState(false);
	const method = chosen !== undefined && pull.merge.methods.includes(chosen) ? chosen : pull.merge.preferred;
	const why = blocked(pull);
	const mine = pull.author.login === pull.viewer.login;
	const approved = reviewersOf(pull).some(
		(each) => each.actor.login === pull.viewer.login && each.verdict === "approved" && !each.stale,
	);
	const idle = doing.pending === undefined;
	const live = pull.state === "open" || pull.state === "draft";
	const act = (act: Act) => () => void doing.run(act);
	const menu: readonly { readonly label: string; readonly act: Act }[] = [
		...(pull.can.update && pull.state === "open"
			? [{ label: "Make it a draft", act: { kind: "ready", ready: false } as const }]
			: []),
		...(live && pull.can.updateBranch
			? [{ label: "Update branch", act: { kind: "updateBranch", sha: pull.sha } as const }]
			: []),
		...(pull.merge.auto && pull.can.write
			? [{ label: "Turn off auto-merge", act: { kind: "auto", on: false, method, sha: pull.sha } as const }]
			: []),
		...(pull.can.update && pull.state === "closed"
			? [{ label: "Reopen", act: { kind: "open", open: true } as const }]
			: []),
	];
	const canClose = live && pull.can.update;
	const choice = pull.state === "open" && pull.can.write && pull.merge.methods.length > 1;
	return (
		<div className="flex max-w-full flex-wrap items-center gap-1.5">
			{(menu.length > 0 || canClose || choice) && (
				<Menu>
					<DropdownMenuTrigger asChild>
						<Button aria-label="More to do" className="text-muted-foreground" size="icon-sm" variant="ghost">
							<MoreHorizontalIcon />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-auto">
						{choice && (
							<DropdownMenuRadioGroup
								onValueChange={(value: string) => setChosen(value as MergeMethod)}
								value={method}
							>
								{pull.merge.methods.map((each) => (
									<DropdownMenuRadioItem key={each} value={each}>
										{METHODS[each]}
									</DropdownMenuRadioItem>
								))}
							</DropdownMenuRadioGroup>
						)}
						{choice && (menu.length > 0 || canClose) && <DropdownMenuSeparator />}
						{menu.map((each) => (
							<DropdownMenuItem disabled={!idle} key={each.label} onSelect={act(each.act)}>
								{each.label}
							</DropdownMenuItem>
						))}
						{canClose && (
							<DropdownMenuItem
								disabled={!idle}
								onSelect={(event: Event) => {
									if (!asking) event.preventDefault();
									setAsking(!asking);
									if (asking) act({ kind: "open", open: false })();
								}}
								onBlur={() => setAsking(false)}
								variant="destructive"
							>
								{asking ? "Close it for everyone?" : "Close pull request"}
							</DropdownMenuItem>
						)}
					</DropdownMenuContent>
				</Menu>
			)}
			{live && !mine && !approved && (
				<Twice
					again="Confirm approval"
					busy={doing.pending === "review"}
					disabled={!idle}
					icon={<CheckIcon />}
					label="Approve"
					onPress={act({ kind: "review", verdict: "approve", body: "", sha: pull.sha, notes: [] })}
					variant="outline"
				/>
			)}
			{approved && live && (
				<span className="flex items-center gap-1 px-1 text-xs text-success">
					<CheckIcon aria-hidden className="size-3.5" />
					You approved
				</span>
			)}
			{pull.state === "draft" && pull.can.update && (
				<Twice
					again="Confirm ready"
					busy={doing.pending === "ready"}
					disabled={!idle}
					icon={<CheckIcon />}
					label="Mark ready"
					onPress={act({ kind: "ready", ready: true })}
				/>
			)}
			{pull.state === "open" &&
				pull.can.write &&
				!pull.merge.auto &&
				pull.merge.methods.length > 0 &&
				(why !== undefined && pull.merge.canAuto && pull.merge.standing === "blocked" ? (
					<Twice
						again="Confirm auto-merge"
						busy={doing.pending === "auto"}
						disabled={!idle}
						icon={<GitMergeIcon />}
						label="Merge when ready"
						onPress={act({ kind: "auto", on: true, method, sha: pull.sha })}
						title={why}
					/>
				) : (
					<Twice
						again="Confirm merge"
						busy={doing.pending === "merge"}
						disabled={!idle || why !== undefined}
						icon={<GitMergeIcon />}
						label={METHODS[method]}
						onPress={act({ kind: "merge", method, sha: pull.sha })}
						title={why}
					/>
				))}
		</div>
	);
}

const VERDICTS = { comment: "Comment", approve: "Approve", changes: "Request changes" } as const;
type Verdict = keyof typeof VERDICTS;

/** The button over the pane's corner: a comment, or a review with the comments on lines that wait for it. */
export function Composer({ pull, doing }: PullShown) {
	const popup = usePopup();
	const part = keyOf(pull);
	const [notes, setNotes] = usePageSlot(NotesSlot, part);
	const [body] = usePageSlot(WordsSlot, `${part}:review`);
	const [mode, setMode] = useState<"comment" | "review">();
	const [verdict, setVerdict] = useState<Verdict>("comment");
	const mine = pull.author.login === pull.viewer.login;
	const live = pull.state === "open" || pull.state === "draft";
	const shown = !live ? "comment" : (mode ?? (notes.length > 0 || body !== "" ? "review" : "comment"));
	const offered: readonly Verdict[] = mine ? ["comment"] : ["comment", "approve", "changes"];
	return (
		<Popover onOpenChange={popup.onOpenChange} open={popup.open}>
			<PopoverTrigger asChild>
				<Button
					aria-label={notes.length > 0 ? `Review, ${notes.length} waiting` : "Comment or review"}
					className="absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 size-10 rounded-full bg-popover shadow-float"
					size="icon"
					variant="outline"
				>
					<MessageSquareIcon />
					{notes.length > 0 && (
						<span
							aria-hidden
							className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums"
						>
							{notes.length}
						</span>
					)}
				</Button>
			</PopoverTrigger>
			<PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] font-sans" side="top" sideOffset={8}>
				{live && (
					<Tabs onValueChange={(value: string) => setMode(value as "comment" | "review")} value={shown}>
						<TabsList>
							<TabsTrigger value="comment">Comment</TabsTrigger>
							<TabsTrigger value="review">
								{notes.length > 0 ? `Review (${notes.length})` : "Review"}
							</TabsTrigger>
						</TabsList>
					</Tabs>
				)}
				{doing.error !== undefined && (
					<p className="text-xs text-destructive" role="alert">
						{doing.error}
					</p>
				)}
				{shown === "comment" ? (
					<Words
						busy={doing.pending === "comment"}
						key="comment"
						label="Write a comment"
						onSend={async (words) => {
							const sent = await doing.run({ kind: "comment", body: words });
							if (sent) popup.onOpenChange(false);
							return sent;
						}}
						part={`${part}:comment`}
						send="Comment"
					/>
				) : (
					<Words
						before={
							offered.length > 1 && (
								<Menu>
									<DropdownMenuTrigger asChild>
										<Button
											className={cn(
												verdict === "approve" && "text-success",
												verdict === "changes" && "text-destructive",
											)}
											size="sm"
											variant="outline"
										>
											{VERDICTS[verdict]}
											<ChevronDownIcon data-icon="inline-end" />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end" className="w-auto">
										<DropdownMenuRadioGroup
											onValueChange={(value: string) => setVerdict(value as Verdict)}
											value={verdict}
										>
											{offered.map((each) => (
												<DropdownMenuRadioItem key={each} value={each}>
													{VERDICTS[each]}
												</DropdownMenuRadioItem>
											))}
										</DropdownMenuRadioGroup>
									</DropdownMenuContent>
								</Menu>
							)
						}
						busy={doing.pending === "review"}
						empty={verdict === "approve" || notes.length > 0}
						key="review"
						label={notes.length > 0 ? "Sum it up (optional)" : "Sum up your review"}
						onSend={async (words) => {
							const sent = await doing.run({
								kind: "review",
								verdict,
								body: words,
								sha: pull.sha,
								notes: [...notes],
							});
							if (sent) {
								setNotes((all) => all.filter((each) => !notes.includes(each)));
								popup.onOpenChange(false);
							}
							return sent;
						}}
						part={`${part}:review`}
						send="Submit review"
					/>
				)}
			</PopoverContent>
		</Popover>
	);
}
