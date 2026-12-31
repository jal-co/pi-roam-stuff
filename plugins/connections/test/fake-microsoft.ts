// A Microsoft of the test's own, in place of `fetch`: its sign-in and as much of Graph as Pi asks, as strict as the
// real one about what Pi must send. Any other address fails, so no test reaches the network.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

type Json = Record<string, unknown>;
export const APP = "11111111-2222-3333-4444-555555555555";
export const ADDRESS = "me@example.com";
const GRAPH = "https://graph.microsoft.com/v1.0";

export interface Asked {
	readonly method: string;
	readonly path: string;
	readonly query: Readonly<Record<string, string>>;
	readonly headers: Headers;
	readonly body: Json;
}
export const person = (address: string, name = address) => ({ emailAddress: { address, name } });
export const mail = (id: string, more: Json = {}): Json => ({
	id,
	conversationId: "c1",
	subject: "Offer",
	from: person("ada@example.com", "Ada"),
	toRecipients: [person(ADDRESS)],
	ccRecipients: [],
	bccRecipients: [],
	receivedDateTime: "2027-03-01T09:00:00Z",
	isRead: true,
	isDraft: false,
	hasAttachments: false,
	bodyPreview: "Hello",
	body: { contentType: "text", content: "Hello, all of it" },
	uniqueBody: { contentType: "text", content: "Hello" },
	changeKey: "k1",
	conversationIndex: Buffer.alloc(27).toString("base64"),
	webLink: `https://outlook.office.com/${id}`,
	...more,
});

/** Which permission a path needs: one of them is enough. */
const NEEDS: readonly (readonly [RegExp, RegExp, readonly string[]])[] = [
	[/^POST$/, /^\/me\/(sendMail|messages\/[^/]+\/send)$/, ["Mail.Send"]],
	[/./, /^\/me\/(messages|mailFolders)\b/, ["Mail.ReadWrite"]],
	[/./, /^\/me\/(events|calendars?|calendarView)\b/, ["Calendars.ReadWrite"]],
	[/^GET$/, /^\/(me\/drive|drives)\b/, ["Files.Read"]],
	[/^GET$/, /^\/users\b|^\/me\/(manager|directReports)$/, ["User.Read.All"]],
	[/^GET$/, /^\/groups\b|^\/me\/memberOf$/, ["GroupMember.Read.All"]],
	[/^GET$/, /^\/me\/joinedTeams$/, ["Team.ReadBasic.All"]],
	[/^GET$/, /^\/me$/, ["User.Read"]],
];

export class FakeMicrosoft {
	readonly asked: Asked[] = [];
	readonly authorized: URL[] = [];
	readonly tokenRequests: Record<string, string>[] = [];
	readonly messages = new Map<string, Json>();
	readonly files = new Map<string, Json[]>();
	readonly events = new Map<string, Json>();
	/** What a path answers, before anything this Microsoft knows by itself: a body, or a function that makes one. */
	readonly known = new Map<string, Json | ((asked: Asked) => Json | Response)>();
	/** What the person ticked, instead of all that was asked. */
	grant: string | undefined;
	/** Fails the exchange of the code, as Microsoft says it. */
	problem: Json | undefined;
	/** What becomes of the next step that others see: the line breaks, or a status. */
	breaks: "line" | number | undefined;
	refreshFails = false;
	expiresIn = 3600;
	readonly file = APP;
	#challenge = "";
	#count = 0;
	readonly #access = new Map<string, readonly string[]>();
	/** Each works once: renewing gives a new one. */
	readonly #refresh = new Map<string, readonly string[]>();
	readonly #real = globalThis.fetch;

	install() {
		globalThis.fetch = async (input, init) => {
			const url = new URL(input instanceof Request ? input.url : input);
			if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return this.#real(input, init);
			assert.equal(init?.redirect, url.href.startsWith(GRAPH) ? "manual" : "error");
			if (/^https:\/\/login\.microsoftonline\.com\/(common|organizations)\/oauth2\/v2\.0\/token$/.test(url.href))
				return this.#token(new URLSearchParams(String(init?.body)));
			if (url.href.startsWith(`${GRAPH}/`)) return this.#graph(url, init);
			throw new Error(`No test may reach ${url.host}`);
		};
	}
	uninstall() {
		globalThis.fetch = this.#real;
	}
	/** Someone who signed in before the test. */
	signedIn(...scopes: string[]): string {
		const access = `access-before-${++this.#count}`;
		this.#access.set(access, ["User.Read", ...scopes]);
		return access;
	}
	expire() {
		this.#access.clear();
	}
	/** The person allows it on Microsoft's page: the browser goes back to Pi. */
	async allow(authUrl: string, state?: string) {
		const url = new URL(authUrl);
		this.authorized.push(url);
		const asked = url.searchParams;
		assert.equal(asked.get("client_id"), APP);
		assert.equal(asked.get("code_challenge_method"), "S256");
		this.#challenge = asked.get("code_challenge") ?? "";
		const redirect = asked.get("redirect_uri") ?? "";
		assert.match(redirect, /^http:\/\/localhost:\d+$/, "the only address of this machine that can be entered");
		const back = new URL(redirect);
		back.searchParams.set("state", state ?? asked.get("state") ?? "");
		back.searchParams.set("code", "a-code");
		return this.#real(back);
	}
	/** Everything others could have noticed. */
	get changes() {
		return this.asked.filter(({ method, path }) => method !== "GET" && !path.endsWith("/getSchedule"));
	}

	#token(form: URLSearchParams): Response {
		const asked = Object.fromEntries(form);
		this.tokenRequests.push(asked);
		assert.equal(asked.client_id, APP);
		assert.equal(asked.client_secret, undefined, "an app on a person's machine has none");
		if (this.problem) return Response.json(this.problem, { status: 400 });
		let scopes: readonly string[];
		if (asked.grant_type === "refresh_token") {
			const kept = this.#refresh.get(asked.refresh_token ?? "");
			if (this.refreshFails || !kept) return Response.json({ error: "invalid_grant" }, { status: 400 });
			this.#refresh.delete(asked.refresh_token ?? "");
			scopes = kept;
		} else {
			const verifier = createHash("sha256").update(asked.code_verifier ?? "");
			assert.equal(verifier.digest("base64url"), this.#challenge, "PKCE");
			assert.equal(asked.redirect_uri, this.authorized.at(-1)?.searchParams.get("redirect_uri"));
			const all = this.grant ?? this.authorized.at(-1)?.searchParams.get("scope") ?? "";
			assert.match(all, /offline_access/);
			scopes = all.split(" ").filter((one) => one !== "offline_access");
		}
		const count = ++this.#count;
		this.#access.set(`access-${count}`, scopes);
		this.#refresh.set(`refresh-${count}`, scopes);
		return Response.json({
			token_type: "Bearer",
			access_token: `access-${count}`,
			refresh_token: `refresh-${count}`,
			expires_in: this.expiresIn,
			scope: scopes.map((one) => `https://graph.microsoft.com/${one}`).join(" "),
		});
	}

	#graph(url: URL, init?: RequestInit): Response {
		const headers = new Headers(init?.headers);
		const scopes = this.#access.get((headers.get("authorization") ?? "").replace("Bearer ", ""));
		const fail = (status: number, message: string) => Response.json({ error: { code: "x", message } }, { status });
		if (!scopes) return fail(401, "The token is no longer valid");
		const method = init?.method ?? "GET";
		const path = decodeURIComponent(url.pathname.slice("/v1.0".length));
		const [, , needs] = NEEDS.find(([how, where]) => how.test(method) && where.test(path)) ?? [];
		assert.ok(needs, `${method} ${path} is nothing Pi should ask for`);
		if (!needs.some((one) => scopes.includes(one))) return fail(403, "Access is denied");
		const body = init?.body === undefined ? {} : (JSON.parse(String(init.body)) as Json);
		const asked: Asked = { method, path, query: Object.fromEntries(url.searchParams), headers, body };
		this.asked.push(asked);

		const seen =
			/\/(sendMail|send|accept|decline|tentativelyAccept)$/.test(path) || /^\/me\/(events|calendars)/.test(path);
		if (method !== "GET" && seen && this.breaks !== undefined) {
			const how = this.breaks;
			this.breaks = undefined;
			if (how === "line") throw new TypeError("fetch failed");
			return fail(how, "It isn't possible");
		}
		const known = this.known.get(path);
		if (typeof known === "function") {
			const made = known(asked);
			return made instanceof Response ? made : Response.json(made);
		}
		if (known) return Response.json(known);
		return this.#mail(asked) ?? this.#calendar(asked) ?? this.#rest(path) ?? fail(404, `${path} isn't there`);
	}
	#rest(path: string): Response | undefined {
		if (path === "/me")
			return Response.json({ id: "u1", mail: ADDRESS, userPrincipalName: "me@example.onmicrosoft.com" });
		return undefined;
	}
	#mail({ body, method, path, query }: Asked): Response | undefined {
		if (path === "/me/sendMail") return new Response(null, { status: 202 });
		if (path === "/me/messages" && method === "GET") {
			const [, wanted] = /conversationId eq '(.*)'/.exec(query.$filter ?? "") ?? [];
			const all = [...this.messages.values()];
			return Response.json({
				value: wanted === undefined ? all : all.filter((one) => one.conversationId === wanted),
			});
		}
		if (path === "/me/messages") {
			const made = mail(`d${this.messages.size + 1}`, { isDraft: true, ...body });
			this.messages.set(String(made.id), made);
			return Response.json(made, { status: 201 });
		}
		const [, id = "", rest = ""] = /^\/me\/messages\/([^/]+)(\/.*)?$/.exec(path) ?? [];
		const one = this.messages.get(id);
		if (!one) return undefined;
		if (rest === "" && method === "GET") return Response.json(one);
		if (rest === "") {
			const next = { ...one, ...body, changeKey: `${one.changeKey}+` };
			this.messages.set(id, next);
			return Response.json(next);
		}
		if (rest === "/createReply" || rest === "/createReplyAll") {
			const draft = mail(`r${this.messages.size + 1}`, {
				isDraft: true,
				subject: `RE: ${one.subject}`,
				from: person(ADDRESS),
				toRecipients: [one.from],
				ccRecipients: rest.endsWith("All") ? one.ccRecipients : [],
				body: { contentType: "html", content: "<html><head></head><body><hr>Hello, all of it</body></html>" },
			});
			this.messages.set(String(draft.id), draft);
			return Response.json(draft, { status: 201 });
		}
		if (rest === "/send") {
			this.messages.delete(id);
			return new Response(null, { status: 202 });
		}
		if (rest === "/attachments" && method === "GET") return Response.json({ value: this.files.get(id) ?? [] });
		if (rest === "/attachments") {
			this.files.set(id, [...(this.files.get(id) ?? []), body]);
			return Response.json(body, { status: 201 });
		}
		const file = this.files.get(id)?.find((file) => rest === `/attachments/${file.id}`);
		return file && Response.json(file);
	}
	#calendar({ body, method, path }: Asked): Response | undefined {
		if (/^\/me\/(calendars\/[^/]+\/)?events$/.test(path) && method === "POST") {
			const made = { id: `e${this.events.size + 1}`, isOrganizer: true, type: "singleInstance", ...body };
			this.events.set(made.id, made);
			return Response.json(made, { status: 201 });
		}
		if (path === "/me/calendarView") return Response.json({ value: [...this.events.values()] });
		const [, id = "", rest = ""] = /^\/me\/events\/([^/]+)(\/.*)?$/.exec(path) ?? [];
		const one = this.events.get(id);
		if (!one) return undefined;
		if (rest !== "") return new Response(null, { status: 202 });
		if (method === "PATCH") this.events.set(id, { ...one, ...body });
		return Response.json(this.events.get(id));
	}
}
