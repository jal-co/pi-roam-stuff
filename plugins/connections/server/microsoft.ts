// Microsoft's sign-in for an app on a person's own machine: it has no secret, and one app lets in accounts of any
// company and private ones. The services themselves answer in `graph.ts`.
import { createHash } from "node:crypto";
import type { CredentialInteraction } from "@earendil-works/pi-roam/v1/server/auth";
import type { Client } from "../client.ts";
import type { ServiceRound, ServiceTool } from "../contract.ts";
import { isRecord } from "../json.ts";
import { isSeen } from "../rules.ts";
import { type BuiltInId, kindOf, SERVICES } from "../services.ts";
import { comeBack, random, SignInProblem } from "./come-back.ts";
import { DIRECTORY } from "./directory-tools.ts";
import { ServiceError, SignInGone, Unauthorized, Unclear } from "./failures.ts";
import { Graph, type GraphTools, wrongArgs } from "./graph.ts";
import { ONEDRIVE } from "./onedrive-tools.ts";
import { CALENDAR } from "./outlook-calendar-tools.ts";
import { MAIL, readOutlookDraft } from "./outlook-tools.ts";
import type { Credential, Provider, Sending } from "./providers.ts";

const REQUEST_MS = 30_000;
/** Asked for on top: a sign-in that lasts. Microsoft doesn't name it among what it granted. */
const LASTING = "offline_access";

const TOOLS: Readonly<Partial<Record<BuiltInId, GraphTools>>> = {
	outlook: MAIL,
	"outlook-calendar": CALENDAR,
	onedrive: ONEDRIVE,
	entra: DIRECTORY,
};

/** A directory has company accounts only: a private one is turned away on Microsoft's own page. */
const signInAt = (service: BuiltInId, what: "authorize" | "token") =>
	`https://login.microsoftonline.com/${service === "entra" ? "organizations" : "common"}/oauth2/v2.0/${what}`;

const scopesFor = (service: BuiltInId, sending: Sending) => {
	const { scopes, sendScope } = SERVICES[service];
	return [...scopes, ...(sending !== "no" && sendScope ? [sendScope] : [])];
};

/** What was granted, written as Pi asks for it: Microsoft may put its address before a name, or change its case. */
const granted = (scope: unknown): string[] =>
	(typeof scope === "string" ? scope.split(" ") : []).map((one) =>
		one.replace(/^https:\/\/graph\.microsoft\.com\//i, "").toLowerCase(),
	);

async function askForToken(service: BuiltInId, form: Record<string, string>, signal?: AbortSignal) {
	const limit = AbortSignal.timeout(REQUEST_MS);
	const response = await fetch(signInAt(service, "token"), {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams(form),
		redirect: "error",
		signal: signal ? AbortSignal.any([signal, limit]) : limit,
	});
	const body: unknown = await response.json().catch(() => undefined);
	return { ok: response.ok, body: isRecord(body) ? body : {} };
}

const expiry = (body: Record<string, unknown>) => Date.now() + (Number(body.expires_in) || 3600) * 1000;

/** AADSTS7000218: Microsoft wants a secret, because the app was entered as one on a web server. */
const problemOf = ({ error, error_codes: codes }: Record<string, unknown>) => {
	if (Array.isArray(codes) && codes.includes(7000218)) return "wrongPlatform";
	return error === "invalid_client" || error === "unauthorized_client" ? "wrongAppId" : "unfinished";
};

async function signIn(
	service: BuiltInId,
	client: Client,
	sending: Sending,
	address: string,
	interaction: CredentialInteraction,
): Promise<Credential> {
	const verifier = random();
	const wanted = scopesFor(service, sending);
	const page = (redirect: string, state: string) => {
		const url = new URL(signInAt(service, "authorize"));
		url.search = new URLSearchParams({
			client_id: client.id,
			redirect_uri: redirect,
			response_type: "code",
			response_mode: "query",
			scope: [...wanted, LASTING].join(" "),
			state,
			code_challenge: createHash("sha256").update(verifier).digest("base64url"),
			code_challenge_method: "S256",
			...(address ? { login_hint: address } : { prompt: "select_account" }),
		}).toString();
		return url.href;
	};
	return comeBack({ by: "Microsoft", page, plain: true }, interaction, async (code, redirect) => {
		const { body, ok } = await askForToken(
			service,
			{
				grant_type: "authorization_code",
				client_id: client.id,
				code,
				redirect_uri: redirect,
				code_verifier: verifier,
			},
			interaction.signal,
		);
		if (!ok) throw new SignInProblem(problemOf(body));
		const { access_token: access, refresh_token: refresh, scope } = body;
		if (typeof access !== "string" || typeof refresh !== "string") throw new SignInProblem("unfinished");
		const given = granted(scope);
		const has = (one: string) => given.includes(one.toLowerCase());
		if (!SERVICES[service].scopes.every(has)) throw new SignInProblem("notAllowed");
		if (sending === "must" && !wanted.every(has)) throw new SignInProblem("untickedSend");
		// Not what else the same app was allowed for another service: only what this one can use.
		const scopes = scopesFor(service, "must").filter(has);
		return { service, client, access, refresh, expires: expiry(body), scopes };
	});
}

async function renew(kept: Credential): Promise<Credential> {
	const { body, ok } = await askForToken(kept.service, {
		grant_type: "refresh_token",
		client_id: kept.client.id,
		refresh_token: kept.refresh,
		scope: [...(kept.scopes ?? SERVICES[kept.service].scopes), LASTING].join(" "),
	});
	const { access_token: access, error, refresh_token: refresh } = body;
	if (ok && typeof access === "string")
		return { ...kept, access, refresh: typeof refresh === "string" ? refresh : kept.refresh, expires: expiry(body) };
	if (/^(invalid_grant|interaction_required|consent_required|invalid_client|unauthorized_client)$/.test(String(error)))
		throw new SignInGone();
	throw new Error("Microsoft didn't renew the sign-in");
}

/** The mailbox's address; an account without a mailbox has the name it signs in with. */
async function account(_service: BuiltInId, access: string, signal?: AbortSignal): Promise<string> {
	try {
		const me = await new Graph(access, signal).get("/me", { $select: "mail,userPrincipalName" });
		return [me.mail, me.userPrincipalName].find((one): one is string => typeof one === "string" && one !== "") ?? "";
	} catch {
		return "";
	}
}

/** The list is Pi's own, so it holds only while Microsoft takes the sign-in. */
async function tools(service: BuiltInId, access: string, signal?: AbortSignal): Promise<ServiceTool[]> {
	await new Graph(access, signal).get("/me", { $select: "id" });
	return Object.entries(TOOLS[service] ?? {}).map(([name, { description, schema }]) => ({
		name,
		description,
		inputSchema: schema as ServiceTool["inputSchema"],
		reads: kindOf(service, name) === "read",
		mark: "",
	}));
}

async function call(
	service: BuiltInId,
	access: string,
	name: string,
	args: Record<string, unknown>,
	_answers: unknown,
	signal?: AbortSignal,
): Promise<ServiceRound> {
	const all = TOOLS[service] ?? {};
	const tool = Object.hasOwn(all, name) ? all[name] : undefined;
	if (!tool) throw new ServiceError("There is no such tool", undefined, true);
	const wrong = wrongArgs(tool.schema, args);
	if (wrong !== undefined) throw new ServiceError(wrong, undefined, true);
	const graph = new Graph(access, signal);
	try {
		return { kind: "complete", result: await tool.run(args, graph) };
	} catch (error) {
		const sure = error instanceof Unauthorized || (error instanceof ServiceError && error.sure);
		// Whatever broke off before the last step changed nothing anybody else sees.
		throw isSeen(kindOf(service, name)) && graph.going && !sure ? new Unclear() : error;
	}
}

export const microsoft: Provider = { signIn, renew, account, tools, call, draft: readOutlookDraft };
