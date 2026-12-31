// Slack, HubSpot and Asana, which only take an app of one's own: each answers here as its real server did on 2026-12-30.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { LOCALHOST_ADDRESS, RETURN_ADDRESS } from "../client.ts";
import { PACKS } from "../packs/files.ts";
import { lookAt } from "../server/added.ts";
import { signInAtService } from "../server/oauth.ts";
import { readPack } from "../server/packs.ts";
import { type AppServer, FakeApps } from "./fake-apps.ts";

const SERVERS: Record<string, AppServer> = {
	slack: {
		resource: "https://mcp.slack.com",
		about: "https://mcp.slack.com/.well-known/oauth-protected-resource",
		issuer: "https://mcp.slack.com",
		authorize: "https://slack.com/oauth/v2_user/authorize",
		token: "https://slack.com/api/oauth.v2.user.access",
		methods: ["client_secret_post"],
		scopes: ["chat:write", "lists:write"],
	},
	hubspot: {
		resource: "https://mcp.hubspot.com",
		about: "https://mcp.hubspot.com/.well-known/oauth-protected-resource",
		issuer: "https://mcp.hubspot.com",
		authorize: "https://mcp.hubspot.com/oauth/authorize/user",
		token: "https://mcp.hubspot.com/oauth/v3/token",
		methods: ["client_secret_post"],
		scopes: [],
	},
	asana: {
		resource: "https://mcp.asana.com/v2/mcp",
		about: "https://mcp.asana.com/.well-known/oauth-protected-resource/v2/mcp",
		issuer: "https://app.asana.com",
		authorize: "https://app.asana.com/-/oauth_authorize",
		token: "https://app.asana.com/-/oauth_token",
		methods: ["client_secret_post", "client_secret_basic"],
		scopes: ["default"],
	},
};

describe("a ready service with an app of one's own", () => {
	const web = new FakeApps(Object.values(SERVERS));
	beforeEach(() => web.install());
	afterEach(() => web.uninstall());

	for (const [name, server] of Object.entries(SERVERS))
		it(`signs in at ${name} with the ID and the secret`, async () => {
			const { app, mcp } = PACKS.map(readPack).find((pack) => pack.name === name)!;
			const { added, unfit } = await lookAt(mcp, undefined);
			assert.deepEqual([added.signIn, unfit], ["app", ""]);
			let page: URL | undefined;
			const state = await signInAtService(
				mcp,
				{
					signal: AbortSignal.timeout(10_000),
					notify: (notice) => {
						if (notice.type !== "auth_url") return;
						page = new URL(notice.url);
						const back = new URLSearchParams({ code: "c", state: page.searchParams.get("state")! });
						void fetch(`${page.searchParams.get("redirect_uri")}?${back}`);
					},
					prompt: () => new Promise<never>(() => {}),
				},
				{ app: { id: "my-app", secret: "made-up" }, scopes: app!.scopes, localhost: app!.localhost },
			);
			assert.equal(state.tokens?.access_token, "token");
			const asked = page!.searchParams;
			const back = app!.localhost ? LOCALHOST_ADDRESS : RETURN_ADDRESS;
			assert.equal(page!.origin + page!.pathname, server.authorize);
			assert.deepEqual(
				[asked.get("client_id"), asked.get("redirect_uri"), asked.get("code_challenge_method"), asked.get("scope")],
				["my-app", back, "S256", app!.scopes.join(" ") || null],
			);
			const { form, basic } = web.exchanged.at(-1)!;
			assert.equal(form.get("redirect_uri"), back);
			assert.equal(form.get("client_secret") ?? basic?.split(":")[1], "made-up");
		});
});
