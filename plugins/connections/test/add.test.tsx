// roam-test: plugins ../primitives
// Adding a service: what a person sees before they connect it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { type Added, BEARER, type Found, type Offer, type PackService } from "../added.ts";
import { AddPage, isAddress, useLook } from "../web/add.tsx";
import { ConnectPage } from "../web/connect.tsx";
import type { Manage } from "../web/places.ts";
import type { Connecting } from "../web/use-connect.ts";
import { drawnPage } from "./page.ts";

const URL_ = "https://key.example.com/mcp";
const FOUND: Found = {
	name: "<b>Gmail</b>",
	about: "![x](https://tracker.example/p.png)",
	domain: "nice.example",
	url: URL_,
	header: BEARER,
	keyed: true,
};
const offer = (more: Partial<Offer["added"]> = {}, unfit: Offer["unfit"] = ""): Offer => ({
	added: {
		service: "added-1",
		title: FOUND.name,
		url: URL_,
		from: FOUND.domain,
		signIn: "key",
		header: BEARER,
		...more,
	},
	unfit,
});

async function pages(answers: { found?: Found[]; offer?: Offer; services?: PackService[] }) {
	const page = await drawnPage({ as: "editor" });
	const started: unknown[][] = [];
	const searched: string[] = [];
	const looked: unknown[] = [];
	const { services = [] } = answers;
	const manage = {
		search: async ({ words }: { words: string }) => {
			searched.push(words);
			if (!answers.found) throw new Error("down");
			return answers.found;
		},
		look: async (asked: unknown) => {
			looked.push(asked);
			return answers.offer;
		},
	} as unknown as Manage;
	const connecting = { now: undefined, problem: undefined, services } as unknown as Connecting;
	const Shown = () => {
		const [added, setAdded] = useState<Added>();
		const looking = useLook(manage, setAdded);
		if (added)
			return (
				<ConnectPage
					added={added}
					connecting={connecting}
					onBack={() => {}}
					another={false}
					mine={[]}
					onConnect={({ at, client, key }) => void started.push([at.kind, client ?? key])}
					onSetup={() => {}}
					places={[]}
					service={added.service}
					start={undefined}
					straight={() => true}
				/>
			);
		return (
			<AddPage
				connections={[]}
				looking={looking}
				manage={manage}
				onBack={() => {}}
				onConnect={() => {}}
				services={services}
			/>
		);
	};
	page.render(<Shown />);
	return { screen: page.screen, user: page.user, looked, started, searched };
}

it("shows the server's real address and where the entry comes from, then hands the key on", async () => {
	const { screen, searched, started, user } = await pages({
		found: [FOUND, { ...FOUND, name: "Only an API", domain: "api.example", url: "" }],
		offer: offer(),
	});
	await user.type(await screen.findByPlaceholderText("Search many more services, or paste an address"), "mail");
	const connect = await screen.findByRole("button", { name: "Connect <b>Gmail</b>" });
	assert.deepEqual(searched, ["mail"], "not at every letter");
	screen.getByText("key.example.com");
	screen.getByText("Only an API");
	assert.equal(screen.queryByRole("button", { name: /Only an API/ }), null);
	assert.equal(document.querySelector('img[src*="tracker"]'), null);
	await user.click(connect);
	await screen.findByText("integrations.sh, as nice.example");
	screen.getByText("key.example.com");
	assert.equal(screen.getByRole("radio", { name: /Only me/ }).getAttribute("aria-checked"), "true");
	const go = screen.getByRole("button", { name: "Connect" }) as HTMLButtonElement;
	assert.equal(go.disabled, true, "not without the key");
	const field = screen.getByLabelText("Key") as HTMLInputElement;
	assert.equal(field.type, "password");
	await user.type(field, "test-key");
	assert.deepEqual(started, [], "nothing before the press");
	await user.click(go);
	await waitFor(() => assert.deepEqual(started, [["mine", "test-key"]]));
	assert.equal(field.value, "");
	await user.click(screen.getByRole("radio", { name: /Share with the team/ }));
	assert.equal(go.disabled, true, "no place to share it with");
});

it("says why a service can't be added, and when the directory is down", async () => {
	const { looked, screen, user } = await pages({ offer: offer({ from: "" }, "ownApp") });
	await user.type(await screen.findByPlaceholderText("Search many more services, or paste an address"), "mail");
	await screen.findByText(/directory can't be reached/);
	await user.click(screen.getByRole("button", { name: "Add MCP" }));
	await user.type(await screen.findByRole("textbox", { name: "Address of the MCP server" }), "key.example.com");
	await user.type(screen.getByRole("textbox", { name: "Name (optional)" }), "Our keys");
	await user.click(screen.getByRole("button", { name: "Continue" }));
	await screen.findByText(/only lets registered apps in/);
	assert.deepEqual(looked, [{ url: "key.example.com", name: "Our keys" }]);
});

it("takes an address in the search field, and keeps it from the directory", async () => {
	const { looked, screen, searched, user } = await pages({ found: [], offer: offer({ from: "" }) });
	await user.type(await screen.findByPlaceholderText("Search many more services, or paste an address"), URL_);
	const add = await screen.findByRole("button", { name: `Connect ${URL_}` });
	await new Promise((resolve) => setTimeout(resolve, 700));
	assert.deepEqual(searched, []);
	assert.equal(screen.queryByText("Searching…"), null);
	await user.click(add);
	await screen.findByLabelText("Key");
	assert.deepEqual(looked, [{ url: URL_ }]);
});

it("knows an address from a service's name", () => {
	for (const text of ["https://a.example/mcp", "a.example.com/mcp"]) assert.equal(isAddress(text), true, text);
	for (const text of ["monday.com", "Notion", "read / write", "https://"]) assert.equal(isAddress(text), false, text);
});

it("asks for the address of a service of one's own, and for a yes to a private one", async () => {
	const url = "https://192.168.1.20/api";
	const { looked, screen, started, user } = await pages({
		offer: offer({ title: "Books", url, from: "", pack: "books", near: true }),
		services: [{ pack: "books", mcp: false, title: "Books", url: "", onlyReads: true, notes: [] }],
	});
	await user.click(await screen.findByRole("button", { name: "Connect Books" }));
	await user.type(screen.getByRole("textbox", { name: "Address of your Books" }), "192.168.1.20");
	await user.click(screen.getByRole("button", { name: "Continue" }));
	await screen.findByText("Connector pack books");
	assert.deepEqual(looked, [{ url: "192.168.1.20", pack: "books" }]);
	screen.getByText(/Pi only reads with it/);
	await user.type(screen.getByLabelText("Key"), "test-key");
	const go = screen.getByRole("button", { name: "Connect" }) as HTMLButtonElement;
	assert.equal(go.disabled, true, "not before the person said it is theirs");
	await user.click(screen.getByRole("checkbox", { name: /192\.168\.1\.20 is in my own network/ }));
	await user.click(go);
	await waitFor(() => assert.deepEqual(started, [["mine", "test-key"]]));
});

it("says how to register an app of one's own, with the address to enter there", async () => {
	const url = "https://own.example.com/mcp";
	const app = {
		console: "https://own.example.com/apps",
		steps: [{ en: "Create an app of the type Native App" }],
		secret: "none" as const,
	};
	const { screen, started, user } = await pages({
		offer: offer({ title: "Own", url, from: "", signIn: "app" }),
		services: [{ pack: "own", mcp: true, title: "Own", url, onlyReads: false, notes: [{ en: "Costs money" }], app }],
	});
	await user.click(await screen.findByRole("button", { name: "Connect Own" }));
	await screen.findByText("Create an app of the type Native App");
	screen.getByText("Costs money");
	screen.getByText("http://127.0.0.1:21847/callback");
	assert.equal(screen.getByRole("link", { name: /Open Own's page for apps/ }).getAttribute("href"), app.console);
	assert.equal(screen.queryByLabelText("Client secret"), null, "none where the service gives none");
	const step = screen.getByText("Create an app of the type Native App");
	const link = screen.getByRole("link", { name: /Open Own's page for apps/ });
	assert.ok(link.compareDocumentPosition(step) & Node.DOCUMENT_POSITION_FOLLOWING, "the page comes before its steps");
	const go = screen.getByRole("button", { name: "Continue to Own" }) as HTMLButtonElement;
	assert.equal(go.disabled, true, "not without the app");
	await user.type(screen.getByLabelText("Client ID"), " my-app ");
	await user.click(go);
	await waitFor(() => assert.deepEqual(started, [["mine", JSON.stringify({ id: "my-app", secret: "" })]]));
});

it("says how to make a key where the pack knows", async () => {
	const url = "https://notes.example.com/mcp";
	const key = { console: "https://notes.example.com/keys", steps: [{ en: "Press New key" }] };
	const { screen, user } = await pages({
		offer: offer({ title: "Notes", url, from: "" }),
		services: [{ pack: "notes", mcp: true, title: "Notes", url, onlyReads: false, notes: [], key }],
	});
	await screen.findByText("notes.example.com, with a key you make there");
	await user.click(screen.getByRole("button", { name: "Connect Notes" }));
	const step = await screen.findByText("Press New key");
	const link = screen.getByRole("link", { name: /Open Notes's page for keys/ }) as HTMLAnchorElement;
	assert.equal(link.href, key.console);
	assert.ok(link.compareDocumentPosition(step) & Node.DOCUMENT_POSITION_FOLLOWING, "the page comes before its steps");
	assert.equal((screen.getByLabelText("Key") as HTMLInputElement).type, "password");
});

it("shows where to make an account to someone without one", async () => {
	const url = "https://notes.example.com/mcp";
	const signUp = { page: "https://app.notes.example.com", line: { en: "Create your team there first" } };
	const { screen, user } = await pages({
		offer: offer({ title: "Notes", url, from: "", signIn: "oauth" }),
		services: [{ pack: "notes", mcp: true, title: "Notes", url, onlyReads: false, notes: [], signUp }],
	});
	await user.click(await screen.findByRole("button", { name: "Connect Notes" }));
	await screen.findByText("No account at Notes yet?");
	screen.getByText("Create your team there first");
	const link = screen.getByRole("link", { name: /Create an account at Notes/ }) as HTMLAnchorElement;
	assert.equal(link.getAttribute("href"), signUp.page);
	assert.equal(link.target, "_blank", "the page in Pi stays open");
});

it("shows a ready service in place of what the directory lists at its hosts", async () => {
	const url = "https://mcp.notes.example/mcp";
	const hosts = ["mcp.notes.example", "notes.example"];
	const { looked, screen, user } = await pages({
		found: [
			{ ...FOUND, name: "notes.example", domain: "notes.example", url: "https://notes.example/mcp" },
			{ ...FOUND, name: "Other", domain: "other.example", url: "https://other.example/mcp" },
		],
		offer: offer({ title: "Notes", url }),
		services: [{ pack: "notes", mcp: true, title: "Notes", url, hosts, onlyReads: false, notes: [] }],
	});
	await user.type(await screen.findByPlaceholderText("Search many more services, or paste an address"), "other");
	await screen.findByRole("button", { name: "Connect Other" });
	assert.equal(screen.queryByRole("button", { name: "Connect notes.example" }), null);
	await user.click(screen.getByRole("button", { name: "Connect Notes" }));
	await waitFor(() => assert.equal(looked.length, 1));
});
