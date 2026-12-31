// roam-test: plugins ../primitives
// A service's logo: whose it is goes by where the server is, never by the name others gave it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { waitFor } from "@testing-library/dom";
import { FEATURED } from "../added.ts";
import { appLogo, fileOf } from "../web/logos.tsx";
import { Tile } from "../web/parts.tsx";
import { drawnPage } from "./page.ts";

it("draws a known service's logo from a file of the plugin", async () => {
	const page = await drawnPage({ as: "editor" });
	page.render(<Tile name="Linear" service="added-1" url="https://mcp.linear.app/mcp" />);
	const picture = await waitFor(() => {
		const found = document.querySelector("img");
		assert.ok(found);
		return found;
	});
	await waitFor(() => assert.ok(picture.complete && picture.naturalWidth > 0));
	assert.equal(new URL(picture.src).hostname, location.hostname, "from this Pi, not from the service");
	assert.doesNotMatch(document.body.textContent, /L/);
});

it("gives a stranger's server called Linear a letter", async () => {
	const page = await drawnPage({ as: "editor" });
	page.render(<Tile name="Linear" service="added-1" url="https://linear.app.example.com/mcp" />);
	await page.screen.findByText("L");
	assert.equal(document.querySelector("img, [data-logo]"), null);
});

it("knows a logo by its whole domain only", () => {
	/** The collections have no free one: they show their letter. */
	const letters = ["Calendly", "Fireflies", "Mollie", "Typeform", "Attio", "Granola"];
	for (const { name, url } of FEATURED)
		assert.equal(fileOf(new URL(url).host) === undefined, letters.includes(name), name);
	assert.ok(fileOf("MCP.Notion.com"));
	for (const host of [
		"notlinear.app",
		"linear.app.",
		"app",
		"",
		"constructor",
		"someone.up.railway.app",
		"x.workers.dev",
	])
		assert.equal(fileOf(host), undefined, host);
});

it("knows the apps behind an account by what they are called there", () => {
	const of = (id: string) => {
		const { host, service } = appLogo(id);
		return service === "added-behind" ? host : service;
	};
	assert.deepEqual(["gmail", "google-calendar", "google-drive", "supabase", "linear-2", "our-own-tool"].map(of), [
		"gmail",
		"calendar",
		"drive",
		"supabase.com",
		"linear.app",
		"",
	]);
});
