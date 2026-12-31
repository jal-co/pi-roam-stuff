// "Create own" on the real page: what a person asks for starts a session of their own, whose agent can write a
// connector and suggest it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import {
	callAnswer,
	owner as machineOwner,
	openPage,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";
import { addressOf } from "./address.ts";
import { sessions } from "./session.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const WISH = "Our booking tool: read appointments";
const GUIDE = "return await tools.mcp__pi_connections__connector_guide({});";

it("starts a session of the person's own, whose agent can read how to write a connector", async () => {
	const page = await openPage(
		{
			plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER],
			as: machineOwner,
			viewport: { width: 1200, height: 1100, phone: false },
			allowWarnings: "only what the page does counts here",
		},
		context,
	);
	try {
		const { as: owner, browser, server: t } = page;
		const place = await t.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
		const script = [callAnswer("codemode", { code: GUIDE }), "Done."];
		await testModelProvider(t, { workspace: place, by: owner, script }, context);
		const once = async <T>(what: string, code: string): Promise<T> => {
			for (let tries = 0; tries < 100; tries++) {
				const value = await browser.evaluate<T>(code);
				if (value) return value;
				await new Promise((resolve) => setTimeout(resolve, 100));
			}
			throw new Error(`never came: ${what}`);
		};
		const press = (name: string) =>
			once(
				name,
				`(() => { const one = [...document.querySelectorAll("button")].find((each) => each.textContent.trim() === ${JSON.stringify(name)} && !each.disabled); one?.click(); return Boolean(one); })()`,
			);
		await page.open(await addressOf(t, owner, "add"));
		await press("Create own");
		// Agents may suggest nothing until an Admin says so, here in the same sheet.
		await once(
			"the switch",
			`(() => { const one = [...document.querySelectorAll('[role="dialog"] [role="switch"]')].at(-1); one?.click(); return Boolean(one); })()`,
		);
		await once(
			"the field",
			`(() => {
				const field = [...document.querySelectorAll('[role="dialog"] textarea')].at(-1);
				if (!field) return false;
				Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, ${JSON.stringify(WISH)});
				return field.dispatchEvent(new Event("input", { bubbles: true }));
			})()`,
		);
		await press("Start");
		const path = await once<string>("the session", `location.pathname.includes("/t/") ? "" : location.pathname`);
		const session = path.split("/").at(-1) as SessionId;
		const { told } = sessions(() => ({ owner, place, t }));
		// Only an agent in a session of one person has the guide.
		assert.match(await told(session), /# Write a connector/);
		await once("the wish in the chat", `document.body.innerText.includes(${JSON.stringify(WISH)})`);
	} finally {
		await page.close(context);
	}
});
