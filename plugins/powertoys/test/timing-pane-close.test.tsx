// roam-test: plugins ../primitives
import assert from "node:assert/strict";
import { it } from "node:test";
import { allow, constant, type SessionId } from "@earendil-works/pi-roam/v1";
import { ids, ROOT_CONVERSATION } from "@earendil-works/pi-roam/v1/testing";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useCommandKeys, useHeld, useHostedRoute } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import primitivesWeb from "../../primitives/web.tsx";
import { TimingPane, timingPaneRoute } from "../contract.web.ts";
import { SessionTiming, type TimingPage } from "../own.ts";
import { CloseTimingCommand, TimingSidePane } from "../web.tsx";
import { closeTabFixture } from "./close-request.tsx";
import { prefer, settable, standInForSession } from "./stand-ins.ts";
import { TestSessionTabsProvider } from "./tabs.tsx";

/** The person's own shortcuts, as the commands plugin stores them. */
const KEYS = { name: "pi.commands.keys", version: 1 };
const piece: readonly string[] = [];
const noOp = () => {};
const emptyPage: TimingPage = { turns: [], firstEntry: null, more: false, live: false };

function TimingFixture({ session }: { readonly session: SessionId }) {
	const route = useHostedRoute(timingPaneRoute, piece, noOp);
	const keys = useCommandKeys(CloseTimingCommand);
	const hold = useHeld(SessionTiming, { session }, ["timingCloseSeq"]);
	return (
		<>
			<button
				data-close-keys={keys}
				data-close-seq={hold.kind === "ready" ? hold.held.data.timingCloseSeq : undefined}
				type="button"
			>
				Focus Timing area
			</button>
			<TimingSidePane conversation={ROOT_CONVERSATION} route={route} session={session} />
		</>
	);
}

it("uses each Timing session's initial counter as a baseline, then closes matching tabs on an advance or command", async () => {
	const session = ids.session("timing-close");
	const otherSession = ids.session("timing-close-other");
	const local = closeTabFixture(TimingPane.part);
	const other = closeTabFixture(TimingPane.part);
	const primarySeq = settable<number>(6);
	const otherSeq = settable<number>(42);
	const page = await componentPage({ facets: [{ name: "jalco.primitives", facet: primitivesWeb }] });
	await prefer(page, KEYS, { [CloseTimingCommand.id]: { add: ["alt+shift+q"] } });
	const serve = (id: SessionId, seq: typeof primarySeq) =>
		standInForSession(page, id, [SessionTiming], (host) =>
			host.serve(
				SessionTiming,
				(_params, _principal, _admitted, self) => ({
					pulse: () => constant(0),
					timingCloseSeq: () => seq.on(self),
					timing: async () => emptyPage,
				}),
				{ admit: () => constant(allow({ granted: ["read"] })) },
			),
		);
	await serve(session, primarySeq);
	await serve(otherSession, otherSeq);
	const render = (id: SessionId, area: typeof local) =>
		page.render(
			<TestSessionTabsProvider value={area.tabs}>
				<TimingFixture session={id} />
			</TestSessionTabsProvider>,
		);
	const focusButton = () => page.screen.getByRole("button", { name: "Focus Timing area" });
	const pressClose = async () => {
		await waitFor(() => assert.ok(focusButton().hasAttribute("data-close-keys")));
		await page.user.click(focusButton());
		await page.user.keyboard("{Alt>}{Shift>}Q{/Shift}{/Alt}");
	};
	const waitForSeq = (seq: number) =>
		waitFor(() => {
			assert.equal(focusButton().getAttribute("data-close-seq"), String(seq));
			assert.equal(document.querySelectorAll('[data-timing-pane="ready"]').length, 1);
		});

	render(session, local);
	await waitForSeq(6);
	assert.deepEqual(local.closed, []);
	primarySeq.set(7);
	await waitFor(() => assert.deepEqual(local.closed, [local.expected]));
	await pressClose();
	assert.deepEqual(local.closed, [local.expected, local.expected]);

	render(otherSession, other);
	await waitForSeq(42);
	assert.deepEqual(other.closed, []);
	primarySeq.set(8);
	otherSeq.set(43);
	await waitFor(() => assert.deepEqual(other.closed, [other.expected]));
	assert.deepEqual(local.closed, [local.expected, local.expected]);

	render(session, local);
	await waitForSeq(8);
	await pressClose();
	assert.deepEqual(local.closed, [local.expected, local.expected, local.expected]);
	assert.deepEqual(other.closed, [other.expected]);
});
