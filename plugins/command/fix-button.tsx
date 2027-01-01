// Friction's Fix button: what it names goes under Queued fixes, where nothing starts by itself.
import { type Context, idOf, PI_WORKSPACE, uuidv7 } from "@earendil-works/pi-roam/v1";
import { useAction, useThing, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { BoardKind } from "./contract.ts";
import { Button, ErrorLine } from "./primitives.web.ts";

export function FixButton({ text, onSent }: { readonly text: (context: Context) => Promise<string>; readonly onSent: () => void }) {
	const pi = useWorkspace(PI_WORKSPACE, ["info"]);
	const root = pi.kind === "ready" ? pi.held.data.info.workspace : undefined;
	const boards = useThings(PI_WORKSPACE, { kind: BoardKind });
	const row = boards.kind === "ready" ? boards.rows[0] : undefined;
	const hold = useThing(BoardKind, root ?? PI_WORKSPACE, root && row && idOf(BoardKind, row), []);
	const write = hold.kind === "ready" ? hold.held.can.write : undefined;
	const action = useAction();
	const send = async () => {
		if (write === undefined) return;
		const result = await action.run(async (ctx) => write.queueFix({ id: uuidv7(), text: (await text(ctx)).slice(0, 1000), at: Date.now() }, ctx));
		if (result.kind === "done") onSent();
	};
	return (
		<>
			<ErrorLine text={action.error} />
			<Button disabled={write === undefined || action.pending} onClick={() => void send()} size="small" variant="outline">
				Fix
			</Button>
		</>
	);
}
