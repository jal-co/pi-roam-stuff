// roam-test: plugins ../primitives
// The card an agent gets a person when it needs a service: what it says and where its button leads.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT, type RequestId } from "@earendil-works/pi-roam/v1";
import { waitFor } from "@testing-library/dom";
import { BEARER } from "../added.ts";
import { Mine } from "../contract.ts";
import { ConnectDescription, ConnectForm } from "../web/connect-card.tsx";
import { drawnPage, piece } from "./page.ts";

async function card(input: object, more: object = {}, added?: { readonly title: string; readonly url: string }) {
	const page = await drawnPage({ as: "editor" });
	if (added)
		await page.host.root(async (ctx) => {
			const service = "added-1";
			await (await ctx.get(Mine, {})).add({ ...added, service, from: "", signIn: "none", header: BEARER }, ctx);
		}, BACKGROUND_CONTEXT);
	const done: unknown[] = [];
	const props = {
		request: "r1" as RequestId,
		input,
		canAnswer: true,
		pending: false,
		failed: false,
		status: "open",
		answer: async (value: unknown) => void done.push(value),
		decline: async () => void done.push("no"),
		...more,
	} as unknown as Parameters<typeof ConnectForm>[0];
	page.render(
		<>
			<h3>
				<ConnectDescription input={props.input} />
			</h3>
			<ConnectForm {...props} />
		</>,
	);
	return { done, screen: page.screen, user: page.user };
}

it("leads to where the service is connected, and takes a no", async () => {
	const { done, screen, user } = await card({ service: "GitHub" });
	await screen.findByRole("heading", { name: "Your agent would like to use GitHub" });
	await user.click(await screen.findByRole("button", { name: "Connect GitHub" }));
	await waitFor(() => assert.match(piece(), /^start\/github$/));
	assert.deepEqual(done, []);
	await user.click(screen.getByRole("button", { name: "Not now" }));
	await waitFor(() => assert.deepEqual(done, ["no"]));
});

it("doesn't take an account that can't be reached for connected", async () => {
	const notion = { title: "Notion", url: "https://mcp.notion.com/mcp" };
	const { screen } = await card({ service: "Notion" }, {}, notion);
	await screen.findByRole("button", { name: "Connect Notion" });
	assert.equal(screen.queryByRole("button", { name: "Go on" }), null);
});

it("leaves a shared account's new sign-in to who may change the place's connections", async () => {
	const { screen } = await card({ service: "Gmail", account: "gone" });
	await screen.findByRole("heading", { name: "Sign in to Gmail again" });
	await screen.findByText(/Somebody who may change the place's connections/);
	assert.equal(screen.getAllByRole("button").length, 1);
});

for (const [status, words] of [
	["open", "Waiting for the person who asked for it."],
	["resolved", "Gmail is connected."],
	["declined", "Gmail isn't connected."],
] as const)
	it(`says in a line how it went, with nothing to press: ${status}`, async () => {
		const { screen } = await card({ service: "Gmail" }, { canAnswer: false, status });
		await screen.findByText(words);
		assert.equal(screen.queryAllByRole("button").length, 0);
	});
