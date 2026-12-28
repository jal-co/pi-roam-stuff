// The checklist in the conversation and in its own view. One list shows in a conversation: the newest update's, live
// from the checklist itself. An older update draws nothing; its step on the run's line says it happened.
import { checkValue } from "@earendil-works/pi-roam/v1";
import { type ThingViewProps, useMessages, useThing } from "@earendil-works/pi-roam/v1/web";
import type { ToolCall } from "@earendil-works/pi-roam/v1/web/transcript";
import { type PlanId, PlanKind, type Step, type Steps, UpdatedDetails, UpdatedSubject } from "./contract.ts";
import { messages } from "./messages.ts";
import { Rows } from "./rows.tsx";
import { useWorking } from "./use-working.ts";

type Set = { readonly plan: PlanId; readonly revision: number; readonly steps?: Steps };

/** A call's details, else its subject: a settled script's call keeps only that. */
function setOf({ details, subject }: ToolCall): Set | undefined {
	if (details !== undefined && checkValue(UpdatedDetails, details) === undefined) return details as UpdatedDetails;
	if (subject !== undefined && subject !== null && checkValue(UpdatedSubject, subject) === undefined)
		return subject as UpdatedSubject;
	return undefined;
}

export function ChecklistCard({ call }: { readonly call: ToolCall }) {
	const set = setOf(call);
	const hold = useThing(PlanKind, call.session, set?.plan, ["steps", "revision"]);
	const { working } = useWorking(call.session);
	if (set === undefined || hold.kind === "loading") return null;
	if (hold.kind === "ready") {
		const { steps, revision } = hold.held.data;
		return revision === set.revision ? <Checklist steps={steps} working={working} /> : null;
	}
	// Gone, or not readable any more: what this call set, when it kept it.
	return set.steps === undefined ? null : <Checklist steps={set.steps} working={false} />;
}

export function ChecklistScreen({ held }: ThingViewProps<typeof PlanKind, ["steps", "revision"]>) {
	return (
		<div data-ui="checklist">
			<div className="mx-auto w-full max-w-3xl px-3 pt-4 pb-8">
				<Checklist steps={held.data.steps} working={false} />
			</div>
		</div>
	);
}

function Checklist({ steps, working }: { readonly steps: readonly Step[]; readonly working: boolean }) {
	const { t } = useMessages(messages);
	if (steps.length === 0) return null;
	const done = steps.filter(({ status }) => status === "done").length;
	return (
		<div data-checklist-card="" data-ui="checklist">
			<div className="flex w-full flex-col gap-2 rounded-xl border bg-card px-3.5 py-3 font-sans text-sm text-foreground select-text">
				<div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
					<span className="font-medium">{t("cardTitle")}</span>
					<span className="flex-none tabular-nums">{t("doneOf", done, steps.length)}</span>
				</div>
				<Rows steps={steps} working={working} />
			</div>
		</div>
	);
}
