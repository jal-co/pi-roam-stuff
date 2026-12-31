// What Pi needs from whoever a person signs in with.
import type { CredentialInteraction } from "@earendil-works/pi-roam/v1/server/auth";
import type { Client } from "../client.ts";
import type { Answers, ServiceRound, ServiceTool } from "../contract.ts";
import type { Mail } from "../mail.ts";
import type { BuiltInId, ProviderId } from "../services.ts";
import type { Read } from "./calls.ts";
import { google } from "./google.ts";
import { microsoft } from "./microsoft.ts";

/** What Secrets keeps for a service. */
export interface Credential {
	readonly service: BuiltInId;
	/** The client it was signed in with: only that one can renew it. */
	readonly client: Client;
	readonly refresh: string;
	readonly access: string;
	readonly expires: number;
	/** What the person allowed; older sign-ins don't say. */
	readonly scopes?: readonly string[];
}

const EARLY_MS = 60_000;
export const isFresh = ({ expires }: Credential) => expires - EARLY_MS > Date.now();

/** Whether to ask for sending too: `must` when that is what the person came for. */
export type Sending = "no" | "also" | "must";

export interface Provider {
	signIn(
		service: BuiltInId,
		client: Client,
		sending: Sending,
		/** The account it should be, `""` when that isn't known. */
		address: string,
		interaction: CredentialInteraction,
	): Promise<Credential>;
	/** Throws `SignInGone` when only a person can sign in again. */
	renew(kept: Credential): Promise<Credential>;
	/** The signed-in person's address, `""` when the service doesn't say. */
	account(service: BuiltInId, access: string, signal?: AbortSignal): Promise<string>;
	/** What the service offers now, of the tools Pi has a word for. */
	tools(service: BuiltInId, access: string, signal?: AbortSignal): Promise<ServiceTool[]>;
	/**
	 * Throws `Unauthorized` when the token no longer counts, and `Unclear` when nobody knows whether a mail or a change
	 * went out.
	 */
	call(
		service: BuiltInId,
		access: string,
		tool: string,
		args: Record<string, unknown>,
		answers: Answers | undefined,
		signal?: AbortSignal,
	): Promise<ServiceRound>;
	/** The mail a draft is now. Throws where a person couldn't see all of it. */
	draft(draftId: string, account: string, read: Read): Promise<Mail>;
}

export const PROVIDERS: Readonly<Record<ProviderId, Provider>> = { google, microsoft };
