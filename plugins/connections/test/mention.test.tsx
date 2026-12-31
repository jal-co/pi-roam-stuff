// roam-test: plugins ../primitives
// Connected accounts in the message box's `@` list: which are there and what each says.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import type { Found, SourceProps } from "@earendil-works/pi-roam/v1/web/mentions";
import { waitFor } from "@testing-library/dom";
import { BEARER } from "../added.ts";
import { ConnectionsKind, Mine } from "../contract.ts";
import type { Named } from "../mention.ts";
import type { ServiceId } from "../services.ts";
import { Source } from "../web/mention.tsx";
import { drawnPage } from "./page.ts";

const added = (title: string) => ({
	service: `added-${title.toLowerCase()}` as ServiceId,
	title,
	url: `https://${title.toLowerCase()}.invalid/mcp`,
	from: "",
	signIn: "none" as const,
	header: BEARER,
});

async function listed() {
	const page = await drawnPage({ as: "editor" });
	const thing = await page.make(ConnectionsKind, { name: "Shared connections" });
	await page.host.root(async (ctx) => {
		await (await ctx.get(Mine, {})).add(added("Diary"), ctx);
		const held = withTicks(await ctx.get(ConnectionsKind.contract, { workspace: page.team, thing }), "edit");
		await held!.add(added("Wiki"), ctx);
	}, BACKGROUND_CONTEXT);
	const rows = async (query: string, enough: (found: Found<Named>) => boolean, more: object = {}) => {
		let last: Found<Named> | undefined;
		const props = {
			query,
			where: { workspace: page.team },
			scope: { workspace: page.team },
			base: true,
			purpose: "insert",
			report: (found: Found<Named>) => {
				last = found;
			},
			...more,
		} as unknown as SourceProps<Named>;
		page.render(<Source {...props} />);
		await waitFor(() => assert.ok(last?.query === query && last.done && enough(last)));
		return last!.items.map(({ hint, label }) => [label, hint]);
	};
	return { page, rows };
}

it("lists the person's own and the place's, each with whose it is", async () => {
	const { rows } = await listed();
	const two = (found: Found<Named>) => found.items.length >= 2;
	assert.deepEqual((await rows("", two)).sort(), [
		["Diary", "Only for you"],
		["Wiki", "Shared with the team"],
	]);
	assert.deepEqual(await rows("dia", ({ items }) => items.length > 0), [["Diary", "Only for you"]]);
	assert.deepEqual(await rows("gmail", () => true), [], "nothing that isn't connected");
	assert.deepEqual(await rows("wiki", () => true, { purpose: "open" }), [], "the command menu has its own");
	assert.deepEqual(await rows("wiki", () => true, { base: false }), []);
});

it("leaves the person's own out of a chat that isn't theirs alone", async () => {
	const { page, rows } = await listed();
	// Any place the person has no role of their own in stands for such a chat.
	const where = { workspace: page.team, session: page.pi as WorkspaceId };
	assert.deepEqual(await rows("", ({ items }) => items.length > 0, { where }), [["Wiki", "Shared with the team"]]);
});
