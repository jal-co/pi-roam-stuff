// A checklist's steps, one row each, and the mark that says where a step stands.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Step, StepStatus } from "./contract.ts";
import { messages } from "./messages.ts";
import { Steps } from "./primitives.web.ts";
import { stepLabel } from "./step-label.ts";

const STANDS = { done: "done", active: "current", pending: "waiting" } as const satisfies Record<StepStatus, string>;

/** The step under way turns only while the agent works: a list can be left unfinished. */
export function Mark({ status, working }: { readonly status: StepStatus; readonly working: boolean }) {
	return <Steps.Mark busy={working} state={STANDS[status]} />;
}

export function Rows({ steps, working }: { readonly steps: readonly Step[]; readonly working: boolean }) {
	const { t } = useMessages(messages);
	return (
		<Steps.Root>
			{steps.map((step, at) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: a step is its place in the list; two may have the same words.
				<Steps.Step busy={working} data-status={step.status} key={at} state={STANDS[step.status]}>
					<span className="sr-only">{t(step.status)}: </span>
					{stepLabel(step)}
				</Steps.Step>
			))}
		</Steps.Root>
	);
}
