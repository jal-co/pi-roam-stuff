// roam-test: plugins ../primitives
import assert from "node:assert/strict";
import { it } from "node:test";
import { allow, constant } from "@earendil-works/pi-roam/v1";
import { Machine, Machines } from "@earendil-works/pi-roam/v1/environments";
import { DESKTOP, ids } from "@earendil-works/pi-roam/v1/testing";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import {
	applyPaneEdit,
	groupsOf,
	type PaneId,
	PaneLayout,
	type PaneNode,
	paneTree,
	splitPane,
} from "@earendil-works/pi-roam/v1/web/layout";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import {
	FocusTitlePreference,
	HideInvitePreference,
	isShiftModEnter,
	MAX_TERMINAL_UPLOAD_BYTES,
	PaneControlsPreference,
	PowertoysTerminalUpload,
	quoteShellPath,
	quoteTerminalUploadPaths,
	SystemMetersPreference,
	sanitizeUploadFilename,
	TerminalDropPastePreference,
	TimingPanePreference,
} from "../contract.ts";
import { dispatchPasteToTerminalField } from "../terminal-upload.ts";
import { PowertoysHold } from "../web.tsx";
import primitivesWeb from "../../primitives/web.tsx";
import { prefer, standInFor } from "./stand-ins.ts";
import { fire } from "./transfer.ts";

const testSession = ids.session("pt-panes-demo");
const unrelatedSession = ids.session("pt-another-session");
const testMachine = ids.thing("dev-host", Machine);

const secondMachine = ids.thing("other-host", Machine);

const PANE_A = "transcript" as PaneId;
const PANE_B = "side:files" as PaneId;
const PANE_C = "side:preview" as PaneId;

function SplitGridHarness() {
	const [tree, setTree] = useState<PaneNode>(() => {
		const initial = paneTree([PANE_A, PANE_B, PANE_C]);
		const withRight = splitPane(initial, PANE_B, initial.paneGroup, "right");
		const rightGroup = groupsOf(withRight).find((g) => g.paneGroup !== initial.paneGroup);
		return rightGroup
			? applyPaneEdit(withRight, { kind: "move", pane: PANE_C, paneGroup: rightGroup.paneGroup, before: null })
			: withRight;
	});
	const [focused, setFocused] = useState<PaneId>(PANE_B);

	return (
		<div data-coding-session={testSession} style={{ width: "1024px", height: "640px", display: "flex" }}>
			<PowertoysHold />
			<div style={{ flex: "1 1 0", display: "flex" }}>
				<PaneLayout
					focused={focused}
					onChange={(edit) => setTree((prev) => applyPaneEdit(prev, edit))}
					onClose={() => {}}
					onFocus={(pane) => setFocused(pane)}
					panes={[
						{ pane: PANE_A, title: "Chat", closable: false, content: <div>Chat body</div> },
						{ pane: PANE_B, title: "Files", closable: true, content: <div>Files body</div> },
						{ pane: PANE_C, title: "Preview", closable: true, content: <div>Preview body</div> },
					]}
					tree={tree}
				/>
			</div>
			<section data-terminals-pane="">
				<div data-terminal="term_1" data-terminal-state="connected">
					<textarea aria-label="Terminal input" data-terminal-input="" data-test-term-field="" />
				</div>
			</section>
			<div data-coding-session={unrelatedSession}>
				<section data-terminals-pane="">
					<div data-terminal="term_2" data-terminal-state="connected">
						<textarea aria-label="Other terminal input" data-terminal-input="" />
					</div>
				</section>
			</div>
		</div>
	);
}

it("sanitizes filenames, quotes POSIX and Windows shell paths, and matches Shift+Mod+Enter", () => {
	assert.equal(sanitizeUploadFilename("../evil/shot 1.png"), ".._evil_shot 1.png");
	assert.equal(sanitizeUploadFilename("", "webp"), "clipboard.webp");
	assert.equal(quoteShellPath("/tmp/uploads/simple-file.png", "posix"), "/tmp/uploads/simple-file.png");
	assert.equal(quoteShellPath("/tmp/my folder/it's.png", "posix"), "'/tmp/my folder/it'\\''s.png'");
	assert.equal(
		quoteTerminalUploadPaths(["C:\\Users\\pi\\My Uploads\\a.png", "C:\\plain.png"], "windows"),
		"'C:\\Users\\pi\\My Uploads\\a.png' 'C:\\plain.png'",
	);

	assert.equal(isShiftModEnter({ key: "Enter", shiftKey: true, metaKey: true, ctrlKey: false, altKey: false }), true);
	assert.equal(isShiftModEnter({ key: "Enter", shiftKey: true, metaKey: false, ctrlKey: true, altKey: false }), true);
	assert.equal(isShiftModEnter({ key: "Enter", shiftKey: false, metaKey: true, ctrlKey: false, altKey: false }), false);
});

it("injects desktop PaneTabBar Zoom/Restore & Split buttons and uploads dropped terminal files as quoted paths", async () => {
	const uploadedBatches: Array<{ session: string; machine: string; names: string[] }> = [];

	const page = await componentPage({ facets: [{ name: "jalco.primitives", facet: primitivesWeb }], viewport: DESKTOP });
	await prefer(page, TimingPanePreference, true);
	await prefer(page, SystemMetersPreference, false);
	await prefer(page, HideInvitePreference, false);
	await prefer(page, FocusTitlePreference, false);
	await prefer(page, PaneControlsPreference, true);
	await prefer(page, TerminalDropPastePreference, true);
	await standInFor(page, [Machines, PowertoysTerminalUpload], (host) => {
		host.serve(
			Machines,
			({ workspace }) => ({
				machines: constant({
					rows: (workspace === testSession ? [testMachine] : [testMachine, secondMachine]).map((machine) => ({
						machine,
						name: machine,
						sortName: machine,
						access: "use" as const,
						agentsWork: true,
						status: "ready" as const,
					})),
					moreAfter: false,
				}),
			}),
			{ admit: () => constant(allow({})) },
		);
		host.serve(
			PowertoysTerminalUpload,
			() => ({
				uploadFiles: async ({ session, machine, files }) => {
					uploadedBatches.push({ session, machine, names: files.map((f) => f.name) });
					const paths = files.map((f) => `/uploads/${session}/a1b2-${f.name}`);
					return { machine: testMachine, paths, quotedText: quoteTerminalUploadPaths(paths, "posix") };
				},
			}),
			{ admit: () => constant(allow({})) },
		);
	});

	page.render(<SplitGridHarness />);

	// 1. Verify quick Zoom & Split controls appear on desktop pane tab bars and toggle Zoom -> Restore.
	await waitFor(() => {
		assert.ok(document.querySelector("[data-powertoys-pane-zoom]") !== null, "renders Zoom button on split band");
		assert.ok(
			document.querySelector("[data-powertoys-split-right]") !== null,
			"renders Split right button on 2-tab group",
		);
		assert.ok(
			document.querySelector("[data-powertoys-split-down]") !== null,
			"renders Split down button on 2-tab group",
		);
	});

	const zoomButtons = document.querySelectorAll<HTMLButtonElement>("[data-powertoys-pane-zoom]");
	const rightGroupZoom = zoomButtons[zoomButtons.length - 1]!;
	assert.equal(rightGroupZoom.getAttribute("aria-pressed"), "false");
	await page.user.click(rightGroupZoom);

	await waitFor(() => {
		const activeZoom = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-powertoys-pane-zoom]")).find(
			(btn) => btn.getAttribute("aria-pressed") === "true",
		);
		assert.ok(activeZoom !== undefined, "switches button into Restore state when zoomed");
		assert.match(activeZoom.textContent ?? "", /Restore/);
	});

	// 2. Verify dropping a file onto `[data-terminal]` uploads and pastes quoted path without Enter.
	await waitFor(() => {
		assert.equal(document.documentElement.dataset.powertoysTerminalDrop, "ready");
	});
	const termField = document.querySelector<HTMLTextAreaElement>("[data-test-term-field]")!;
	let pastedIntoPty = "";
	termField.addEventListener("paste", (ev) => {
		ev.preventDefault();
		pastedIntoPty = (ev as ClipboardEvent).clipboardData?.getData("text/plain") ?? "";
	});

	const termEl = document.querySelector<HTMLElement>("[data-terminal]")!;
	const fakeFile = new File([new Uint8Array([137, 80, 78, 71])], "my shot.png", { type: "image/png" });
	await waitFor(() => {
		fire(termEl, "dragover", { files: [fakeFile], types: ["Files"] });
		assert.equal(termEl.getAttribute("data-powertoys-drop-active"), "true");
	});
	fire(termEl, "drop", {
		files: [fakeFile],
		types: ["Files"],
	});

	await waitFor(() => {
		assert.equal(termEl.getAttribute("data-powertoys-upload-error"), null);
		assert.equal(uploadedBatches.length, 1);
		assert.deepEqual(uploadedBatches[0], { session: testSession, machine: testMachine, names: ["my shot.png"] });
		assert.equal(pastedIntoPty, `'/uploads/${testSession}/a1b2-my shot.png'`);
		assert.equal(pastedIntoPty.endsWith("\n"), false, "never appends Enter");
	});

	const otherField = document.querySelector<HTMLTextAreaElement>("[data-terminal='term_2'] textarea")!;
	assert.equal(fire(otherField, "paste", { files: [fakeFile], getData: () => "" }), false);
	assert.match(
		otherField.parentElement?.querySelector('[role="alert"]')?.textContent ?? "",
		/Upload the file in Files/,
	);
	assert.equal(uploadedBatches.length, 1);
	assert.equal(otherField.value, "");

	assert.equal(
		fire(otherField, "paste", { files: [], getData: () => "ordinary text" }),
		true,
		"plain text paste remains native",
	);

	// An oversized second file must not cause the first file to be read or the batch to be sent.
	const first = new File(["notes"], "notes.txt", { type: "text/plain" });
	let readFirst = false;
	Object.defineProperty(first, "arrayBuffer", {
		value: async () => {
			readFirst = true;
			return new ArrayBuffer(0);
		},
	});
	const big = new File([], "large.txt", { type: "text/plain" });
	Object.defineProperty(big, "size", { value: MAX_TERMINAL_UPLOAD_BYTES + 1 });
	fire(termEl, "drop", { files: [first, big], types: ["Files"] });
	await waitFor(() => assert.match(termEl.getAttribute("data-powertoys-upload-error") ?? "", /16 MiB/));
	assert.equal(readFirst, false);
	assert.equal(uploadedBatches.length, 1);

	pastedIntoPty = "";
	// Clipboard image paste uses the same pinned target, including browsers exposing clipboard items only.
	assert.equal(
		fire(termField, "paste", { items: [{ kind: "file", getAsFile: () => fakeFile }], getData: () => "" }),
		false,
	);
	await waitFor(() => {
		assert.equal(uploadedBatches.length, 2);
		assert.deepEqual(uploadedBatches[1], uploadedBatches[0]);
		assert.equal(termEl.getAttribute("data-powertoys-upload-error"), null);
		assert.equal(pastedIntoPty, `'/uploads/${testSession}/a1b2-my shot.png'`);
	});

	// Direct helper verification
	dispatchPasteToTerminalField(termField, "'/tmp/second file.png'");
	assert.equal(pastedIntoPty, "'/tmp/second file.png'");
});
