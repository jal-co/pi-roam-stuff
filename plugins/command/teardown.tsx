// A task's teardown, for a person to confirm: what happens, and the report Command gets.
import { type Static } from "@earendil-works/pi-roam/v1";
import type { RequestFormProps } from "@earendil-works/pi-roam/v1/web";
import type { Teardown } from "./contract.ts";
import { Button, ErrorLine, Request } from "./primitives.web.ts";

type Props = RequestFormProps<Static<typeof Teardown.input>, Static<typeof Teardown.answer>>;

export function TeardownForm({ input, canAnswer, refreshing, pending, failed, answer, decline }: Props) {
	if (!canAnswer && !refreshing) return null;
	const disabled = pending || refreshing;
	return (
		<div data-ask-dock="" data-ui="command" style={{ display: "contents" }}>
			<Request.Body>
				<ErrorLine text={failed ? "That didn't go through. Try again." : undefined} />
				<p className="text-pretty">Stops this task, removes its worktree and takes its chat out of the list. The branch stays, and Find past chats brings it back. If any work isn't committed and pushed, the worktree and chat stay too.</p>
				<Request.Quote aria-label="Final report">{input.report}</Request.Quote>
				<Request.Footer>
					<Button disabled={disabled} variant="outline" onClick={() => void decline()}>Keep it</Button>
					<Button disabled={disabled} variant="danger" onClick={() => void answer({})}>Clean up</Button>
				</Request.Footer>
			</Request.Body>
		</div>
	);
}
