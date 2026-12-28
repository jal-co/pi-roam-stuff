// The threshold form on a real server's settings: defaults, one-field writes on blur, live outside updates, and read-only
// display.
// roam-test: plugins ../primitives
import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useThing } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import primitivesWeb from "../../primitives/web.tsx";
import { CompactionSettingsForm, SETTINGS_READ } from "../compaction-settings.tsx";
import { CompactionSettingsKind } from "../contract.ts";

const NO_ROUTE = { value: undefined, inner: [], go: () => {}, replace: () => {} };
type Id = Awaited<ReturnType<typeof make>>;
const make = (page: ComponentPage) => page.make(CompactionSettingsKind, { name: "Compaction thresholds" });

/** The form of settings made in the reader's place. */
async function opened(as: "editor" | "viewer" = "editor") {
	const page = await componentPage({ as, facets: [{ name: "jalco.primitives", facet: primitivesWeb }] });
	const settings = await make(page);
	page.render(<Settings settings={settings} workspace={page.team} />);
	return { page, settings };
}

/** The Settings part, held as its host holds it. */
function Settings({ settings, workspace }: { readonly settings: Id; readonly workspace: WorkspaceId }) {
	const hold = useThing(CompactionSettingsKind, workspace, settings, SETTINGS_READ);
	return hold.kind === "ready" ? (
		<CompactionSettingsForm
			held={hold.held}
			readOnly={false}
			kept={null}
			route={NO_ROUTE}
			thing={settings}
			workspace={workspace}
		/>
	) : null;
}

const field = (name: "backgroundKiB" | "blockingKiB") =>
	document.querySelector<HTMLInputElement>(`[data-threshold="${name}"]`);

const configures = (page: ComponentPage) =>
	page.calls.log.filter(({ method }) => method === "configure").map(({ args }) => args[0]);

it("shows the 512 and 768 KiB defaults and writes each edited field on blur", async () => {
	const { page } = await opened();
	await waitFor(() => {
		assert.equal(field("backgroundKiB")?.value, "512");
		assert.equal(field("blockingKiB")?.value, "768");
	});

	await page.user.clear(field("backgroundKiB")!);
	await page.user.type(field("backgroundKiB")!, "256");
	await page.user.tab();
	await waitFor(() => assert.deepEqual(configures(page), [{ backgroundKiB: 256 }]));
	await page.loaded();
	assert.deepEqual([field("backgroundKiB")!.value, field("blockingKiB")!.value], ["256", "768"]);

	await page.user.clear(field("blockingKiB")!);
	await page.user.type(field("blockingKiB")!, "1024");
	await page.user.tab();
	await waitFor(() => assert.deepEqual(configures(page), [{ backgroundKiB: 256 }, { blockingKiB: 1024 }]));
	await page.loaded();
	assert.deepEqual([field("backgroundKiB")!.value, field("blockingKiB")!.value], ["256", "1024"]);
});

it("writes nothing on a focus and blur alone and follows an outside update", async () => {
	const { page, settings } = await opened();
	await waitFor(() => assert.equal(field("backgroundKiB")?.value, "512"));

	await page.user.click(field("backgroundKiB")!);
	await page.user.tab();
	assert.deepEqual(configures(page), []);
	const outside = await page.host.get(
		CompactionSettingsKind.contract,
		{ workspace: page.team, thing: settings },
		context,
	);
	await withTicks(outside, "edit")!.configure({ backgroundKiB: 384 }, context);
	await waitFor(() => assert.equal(field("backgroundKiB")?.value, "384"));
	outside.release();
});

it("shows labelled values without inputs when Edit is not granted", async () => {
	const { page } = await opened("viewer");
	await page.screen.findByText("Background compaction target (KiB)");
	await page.screen.findByText("Blocking safety threshold (KiB)");
	await page.screen.findByText("512 KiB");
	await page.screen.findByText("768 KiB");
	assert.equal(field("backgroundKiB"), null);
	assert.equal(field("blockingKiB"), null);
	assert.deepEqual(configures(page), []);
});
