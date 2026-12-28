// A checklist's steps, one row each, and the mark that says where a step stands.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Step, StepStatus } from "./contract.ts";
import { cn } from "./cn.ts";
import { CheckIcon, CircleDashedIcon, CircleDotIcon } from "./drawn/icons.js";
import { Spinner } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import { stepLabel } from "./step-label.ts";

/** The step under way turns only while the agent works: a list can be left unfinished. */
export function Mark({ status, working }: { readonly status: StepStatus; readonly working: boolean }) {
	return (
		<span aria-hidden className="flex h-5 w-3.5 flex-none items-center justify-center">
			{status === "done" ? (
				<CheckIcon className="size-3.5 text-muted-foreground" />
			) : status === "pending" ? (
				<CircleDashedIcon className="size-3.5 text-muted-foreground opacity-70" />
			) : working ? (
				<Spinner className="size-3.5" />
			) : (
				<CircleDotIcon className="size-3.5" />
			)}
		</span>
	);
}

export function Rows({ steps, working }: { readonly steps: readonly Step[]; readonly working: boolean }) {
	const { t } = useMessages(messages);
	return (
		<ol className="flex flex-col gap-1.5">
			{steps.map((step, at) => (
				<li
					aria-current={step.status === "active" ? "step" : undefined}
					className="flex min-w-0 items-start gap-2 leading-5"
					data-status={step.status}
					// biome-ignore lint/suspicious/noArrayIndexKey: a step is its place in the list; two may have the same words.
					key={at}
				>
					<Mark status={step.status} working={working} />
					<span
						className={cn(
							"min-w-0 flex-1 wrap-anywhere",
							step.status === "done" && "text-muted-foreground",
							step.status === "active" && "font-medium",
						)}
					>
						<span className="sr-only">{t(step.status)}: </span>
						{stepLabel(step)}
					</span>
				</li>
			))}
		</ol>
	);
}
