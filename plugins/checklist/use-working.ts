// Whether a session's main agent works now, and which conversation is its own, from the summary every session list reads.
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { ROOT_MAIN, type SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import { useWorkspace } from "@earendil-works/pi-roam/v1/web";

export function useWorking(session: SessionId) {
	const hold = useWorkspace(session, ["activity"]);
	const summary = hold.kind === "ready" ? (hold.held.data.activity.summary as SessionSummary | null) : null;
	return { working: summary?.run === "busy", main: summary?.main ?? ROOT_MAIN };
}
