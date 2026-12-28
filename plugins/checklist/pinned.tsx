// The checklist by the message box, in view however far a long run has scrolled: one line with the step under way and how
// far it got, the whole list on a press. Gone once every step is done.
import { idOf, type SessionId } from "@earendil-works/pi-roam/v1";
import { useMessages, useThing, useThings } from "@earendil-works/pi-roam/v1/web";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type PlanId, PlanKind } from "./contract.ts";
import { ChevronDownIcon } from "./drawn/icons.js";
import { Popover } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import { Mark, Rows } from "./rows.tsx";
import { stepLabel } from "./step-label.ts";
import { useWorking } from "./use-working.ts";

export function PinnedChecklist({ where }: ComposerButtonProps) {
	return where.session === undefined ? null : <InSession conversation={where.conversation} session={where.session} />;
}

function InSession({
	session,
	conversation,
}: {
	readonly session: SessionId;
	readonly conversation: ComposerButtonProps["where"]["conversation"];
}) {
	const things = useThings(session, { kind: PlanKind, from: "here" });
	const { working, main } = useWorking(session);
	const row = things.kind === "ready" ? things.rows.at(-1) : undefined;
	const plan = row && idOf(PlanKind, row);
	// The list is the main agent's: a subagent's message box has none.
	if (plan === undefined || (conversation !== undefined && conversation !== main)) return null;
	return <Pinned plan={plan} session={session} working={working} />;
}

function Pinned({
	plan,
	session,
	working,
}: {
	readonly plan: PlanId;
	readonly session: SessionId;
	readonly working: boolean;
}) {
	const { t } = useMessages(messages);
	const hold = useThing(PlanKind, session, plan, ["steps"]);
	if (hold.kind !== "ready") return null;
	const { steps } = hold.held.data;
	const step = steps.find(({ status }) => status === "active") ?? steps.find(({ status }) => status === "pending");
	if (step === undefined) return null;
	const progress = t("doneOf", steps.filter(({ status }) => status === "done").length, steps.length);
	return (
		<div data-checklist-pinned="" data-ui="checklist">
			<Popover.Root>
				<Popover.Trigger
					className="group/pinned flex min-h-7 w-full min-w-0 items-center gap-2 rounded-md px-2 text-start font-sans text-xs text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:text-foreground pointer-coarse:min-h-11"
					title={t("showAll")}
				>
					<Mark status={step.status} working={working} />
					<span className="min-w-0 flex-1 truncate text-foreground">{stepLabel(step)}</span>
					<span className="flex-none tabular-nums">{progress}</span>
					<ChevronDownIcon
						aria-hidden
						className="size-3.5 flex-none rotate-180 transition-[rotate] duration-150 ease-out group-data-[state=open]/pinned:rotate-0"
					/>
				</Popover.Trigger>
				<Popover.Content
					data-ui="checklist"
					align="start"
					aria-label={t("cardTitle")}
					className="max-h-[min(24rem,var(--available-height))] w-(--trigger-width) overflow-y-auto overscroll-contain p-3 font-sans"
					collisionPadding={8}
					side="top"
				>
					<Rows steps={steps} working={working} />
				</Popover.Content>
			</Popover.Root>
		</div>
	);
}
