// The label for a step: its present-tense active form while under way, otherwise its subject.
import type { Step } from "./contract.ts";

export function stepLabel(step: Step): string {
	return step.status === "active" && step.activeForm !== undefined ? step.activeForm : step.text;
}
