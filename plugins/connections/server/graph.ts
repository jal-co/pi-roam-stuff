// Requests to Microsoft Graph, the one API behind Outlook, OneDrive and the directory. Pi says itself what each tool
// takes and gives back: an agent never gets to write a path or a filter of its own.
import { createHmac, randomBytes } from "node:crypto";
import type { JsonObject } from "@earendil-works/pi-roam/v1";
import { isRecord } from "../json.ts";
import { GRAPH } from "../services.ts";
import { refused, ServiceError, Unauthorized } from "./failures.ts";

const REQUEST_MS = 120_000;
type Json = Record<string, unknown>;
type Query = Readonly<Record<string, string | number | undefined>>;

export interface GraphTool {
	readonly description: string;
	readonly schema: JsonObject;
	run(args: Json, graph: Graph): Promise<Json>;
}
export type GraphTools = Readonly<Record<string, GraphTool>>;

const wordsOf = (body: unknown, status: number): string => {
	const error = isRecord(body) && isRecord(body.error) ? body.error : {};
	const said = typeof error.message === "string" ? error.message.trim() : "";
	if (status === 429) return "Microsoft wants Pi to wait a moment";
	return said === "" ? `Microsoft answered with status ${status}` : said.slice(0, 500);
};

export class Graph {
	/** Whether the step that can't be taken back is on its way: when it breaks off now, nobody knows. */
	going = false;
	readonly #token: string;
	readonly #signal: AbortSignal | undefined;
	constructor(token: string, signal?: AbortSignal) {
		this.#token = token;
		this.#signal = signal;
	}

	get(path: string, query: Query = {}, headers: Record<string, string> = {}): Promise<Json> {
		const url = new URL(GRAPH + path);
		for (const [name, value] of Object.entries(query))
			if (value !== undefined) url.searchParams.set(name, String(value));
		return this.#json(url, { headers });
	}
	post(path: string, body: Json, headers: Record<string, string> = {}): Promise<Json> {
		return this.#json(new URL(GRAPH + path), { method: "POST", body: JSON.stringify(body), headers });
	}
	patch(path: string, body: Json): Promise<Json> {
		return this.#json(new URL(GRAPH + path), { method: "PATCH", body: JSON.stringify(body) });
	}
	/** Where a file can be had for a short time, without the sign-in. */
	async whereIs(path: string): Promise<string> {
		const response = await this.#send(new URL(GRAPH + path), {});
		const where = response.headers.get("location");
		if (response.status < 300 || response.status > 399 || !where) throw await this.#failed(response);
		await response.body?.cancel();
		return where;
	}

	/** A page of a list. `next` is what the call before gave back: it only counts for the same list. */
	page(path: string, query: Query, next: unknown, headers: Record<string, string> = {}): Promise<Json> {
		if (next === undefined) return this.get(path, query, headers);
		const [kept = "", seal = ""] = String(next).split(".");
		const url = Buffer.from(kept, "base64url").toString("utf8");
		if (seal !== sealOf(path, url))
			throw new ServiceError("This page belongs to another list: leave it out to start again", undefined, true);
		return this.#json(new URL(url), { headers });
	}

	async #send(url: URL, { headers, ...init }: RequestInit): Promise<Response> {
		const limit = AbortSignal.timeout(REQUEST_MS);
		const response = await fetch(url, {
			...init,
			headers: {
				Authorization: `Bearer ${this.#token}`,
				Accept: "application/json",
				...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
				...(headers as Record<string, string> | undefined),
			},
			// The token goes to Graph and nowhere else.
			redirect: "manual",
			signal: this.#signal ? AbortSignal.any([this.#signal, limit]) : limit,
		});
		if (response.status === 401) throw new Unauthorized();
		return response;
	}
	async #failed(response: Response): Promise<ServiceError> {
		const body: unknown = await response.json().catch(() => undefined);
		return new ServiceError(wordsOf(body, response.status), response.status, refused(response.status));
	}
	async #json(url: URL, init: RequestInit): Promise<Json> {
		const response = await this.#send(url, init);
		if (!response.ok) throw await this.#failed(response);
		const text = await response.text();
		if (text === "") return {};
		const body: unknown = JSON.parse(text);
		if (!isRecord(body)) throw new ServiceError("Microsoft answered in a way Pi doesn't know");
		return body;
	}
}

/** One name in a path, whatever is in it. */
export const part = (value: unknown): string => {
	const text = String(value);
	if (text === "" || text === "." || text === "..") throw new ServiceError("An ID is empty", undefined, true);
	return encodeURIComponent(text);
};
/** A text in a filter, between its quotes. */
export const quoted = (value: unknown): string => `'${String(value).replaceAll("'", "''")}'`;

export const listIn = (body: Json): Json[] => (Array.isArray(body.value) ? body.value.filter(isRecord) : []);
/**
 * Sealed by this Pi until it restarts: with an address of its own an agent could read past the service it was given,
 * since Microsoft lets one sign-in read whatever the same app was ever allowed.
 */
const KEY = randomBytes(32);
const sealOf = (path: string, url: string) =>
	createHmac("sha256", KEY)
		.update(JSON.stringify([path, url]))
		.digest("base64url");
/** What the next page of the list at `path` is asked for with. */
export const nextOf = (path: string, body: Json): Json => {
	const link = textIn(body["@odata.nextLink"]);
	if (!link.startsWith(`${GRAPH}/`)) return {};
	return { next: `${Buffer.from(link).toString("base64url")}.${sealOf(path, link)}` };
};
export const textIn = (value: unknown): string => (typeof value === "string" ? value : "");
/** Without what is empty: an agent reads less and misses nothing. */
export const tidy = (all: Json): Json =>
	Object.fromEntries(
		Object.entries(all).filter(
			([, value]) =>
				value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0),
		),
	);
/** The answer as data and, for whoever reads text only, as text. */
export const answer = (data: Json): Json => ({
	content: [{ type: "text", text: JSON.stringify(data) }],
	structuredContent: data,
});

// What a tool takes, in the little of JSON Schema that Pi writes itself.

const MOST = 50;
export const string = (description: string): JsonObject => ({ type: "string", description });
export const strings = (description: string): JsonObject => ({
	type: "array",
	items: { type: "string" },
	description,
});
export const yesNo = (description: string): JsonObject => ({ type: "boolean", description });
export const oneOfThese = (values: readonly string[], description: string): JsonObject => ({
	type: "string",
	enum: [...values],
	description,
});
export const NEXT = string("The `next` of the answer before, for more of the same list");
export const LIMIT: JsonObject = { type: "integer", minimum: 1, maximum: MOST, description: "How many, 20 without it" };
export const takes = (properties: { [name: string]: JsonObject }, ...required: string[]): JsonObject => ({
	type: "object",
	additionalProperties: false,
	properties,
	required,
});
export const limitOf = (args: Json): number => (typeof args.limit === "number" ? args.limit : 20);

const fits = (schema: unknown, value: unknown): boolean => {
	if (!isRecord(schema)) return false;
	if (Array.isArray(schema.enum)) return schema.enum.includes(value);
	switch (schema.type) {
		case "string":
			return typeof value === "string" && value.length <= 200_000;
		case "boolean":
			return typeof value === "boolean";
		case "integer":
			return (
				Number.isInteger(value) &&
				Number(value) >= Number(schema.minimum ?? 0) &&
				Number(value) <= Number(schema.maximum ?? Number.MAX_SAFE_INTEGER)
			);
		case "array":
			return Array.isArray(value) && value.every((one) => fits(schema.items, one));
		default:
			return isRecord(value) && wrongArgs(schema, value) === undefined;
	}
};
/** What is wrong with `args`, `undefined` where all is well. Nothing goes out that Pi doesn't know. */
export function wrongArgs(schema: Json, args: Json): string | undefined {
	const properties = isRecord(schema.properties) ? schema.properties : {};
	for (const [name, value] of Object.entries(args)) {
		if (!Object.hasOwn(properties, name)) return `There is no field "${name}"`;
		if (!fits(properties[name], value)) return `The field "${name}" is wrong`;
	}
	const missing = (Array.isArray(schema.required) ? schema.required : []).find((name) => !Object.hasOwn(args, name));
	return missing === undefined ? undefined : `The field "${missing}" is missing`;
}
