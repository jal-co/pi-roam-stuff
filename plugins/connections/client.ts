// A provider's client as the person gives it to Pi: the file Google Cloud lets them download, or the ID Microsoft gives
// an app.
import { isRecord } from "./json.ts";
import type { ProviderId } from "./services.ts";

export interface Client {
	readonly id: string;
	/** `""` for an app at Microsoft: on a person's own machine it has none. */
	readonly secret: string;
}
/** `wrongType`: a client made for a web page, which can't come back to this machine. */
export type ClientProblem = "notAClient" | "wrongType" | "notAnAppId";

const APP_ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export const readClient = (provider: ProviderId, text: string): Client | ClientProblem => {
	if (provider === "google") return readFile(text);
	const id = text.trim().toLowerCase();
	return APP_ID.test(id) ? { id, secret: "" } : "notAnAppId";
};

function readFile(text: string): Client | ClientProblem {
	let file: unknown;
	try {
		file = JSON.parse(text);
	} catch {
		return "notAClient";
	}
	if (!isRecord(file)) return "notAClient";
	const { installed } = file;
	if (!isRecord(installed)) return isRecord(file.web) ? "wrongType" : "notAClient";
	const { client_id: id, client_secret: secret } = installed;
	if (typeof id !== "string" || !id.endsWith(".apps.googleusercontent.com")) return "notAClient";
	return typeof secret === "string" && secret !== "" ? { id, secret } : "notAClient";
}

/** Whether two addresses are one Google account: Gmail reads past dots, what follows a plus, and its older name. */
export const sameGoogle = (a: string, b: string) => googleName(a) === googleName(b);
const isGmail = (address: string) => /@(gmail|googlemail)\.com$/i.test(address.trim());
function googleName(address: string): string {
	const whole = address.trim().toLowerCase();
	if (!isGmail(whole)) return whole;
	return `${whole.slice(0, whole.lastIndexOf("@")).replace(/\+.*$/, "").replaceAll(".", "")}@gmail.com`;
}

/**
 * Whether a new account at `address` has a client to sign in with: one of its own from before, among `keys`, or the one
 * for all accounts. At Google that is mostly a company's, which shuts private addresses out. An app at Microsoft lets
 * both in.
 */
export const hasClient = (provider: ProviderId, address: string, keys: readonly string[], forAll: boolean) =>
	keys.some((key) => sameGoogle(key, address)) || (forAll && (provider !== "google" || !isGmail(address)));

/** An app a person registered at a service for Pi. Some services give it no secret. */
export interface OwnApp {
	readonly id: string;
	readonly secret?: string;
}
/** Where the browser comes back to with such an app. Services compare it letter by letter, so it is always the same. */
export const RETURN_PORT = 21847;
export const RETURN_ADDRESS = `http://127.0.0.1:${RETURN_PORT}/callback`;
/** The same place, for services that take an address on one's own computer only under this name. */
export const LOCALHOST_ADDRESS = `http://localhost:${RETURN_PORT}/callback`;

const PART = /^[\x21-\x7e]{1,1000}$/;
export function readOwnApp(text: string): OwnApp | "wrongApp" {
	let given: unknown;
	try {
		given = JSON.parse(text);
	} catch {
		return "wrongApp";
	}
	if (!isRecord(given)) return "wrongApp";
	const { id, secret = "" } = given;
	if (typeof id !== "string" || !PART.test(id) || typeof secret !== "string") return "wrongApp";
	if (secret === "") return { id };
	return PART.test(secret) ? { id, secret } : "wrongApp";
}
