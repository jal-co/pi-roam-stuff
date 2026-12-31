// What a person does with accounts: the same for their own and for those shared with a place.
import {
	type Ctx,
	forbidden,
	invalid,
	type PersonId,
	type PiRoamPrincipal,
	type Self,
	type Watchable,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Secrets, withSecret } from "@earendil-works/pi-roam/v1/server/secrets";
import type { AccountId } from "../activity.ts";
import { type Added, BEARER, hostOf, isKeyHeader, type Offer } from "../added.ts";
import { type Client, sameGoogle } from "../client.ts";
import { Packs } from "../contract.server.ts";
import type { SignInMethod } from "../contract.ts";
import { type Rule, rulesFor, type WorkingKind } from "../rules.ts";
import { builtIn, kindsOf, PROVIDER_IDS, type ProviderId, SERVICES, type ServiceId } from "../services.ts";
import { Accounts, decode } from "./account.ts";
import { entryOf, idOf, lookAt, lookAtRest } from "./added.ts";
import { type AccountRow, Book, PERSONAL, type PlaceId, secretThing } from "./book.ts";
import { isBuiltIn, plain, search } from "./directory.ts";
import { Log } from "./log.ts";
import { publicUrl } from "./net.ts";
import type { AddedCredential, OfApp } from "./oauth.ts";
import { type Pack, packFor } from "./packs.ts";
import { restUrl } from "./rest.ts";
import { dropSecrets, personalThing } from "./secret.ts";
import { problem, SignIns } from "./sign-ins.ts";
import { accountsNow, connectorsNow, usedBy } from "./suggest.ts";
import { ofWhom, packsFor, Written } from "./written.ts";

type Context = Ctx<PiRoamPrincipal>;

/** An added service as Pi keeps it, whatever the page sent. */
function checked(given: Added, packs: ReadonlyMap<string, Pack>): Added {
	const { from, header, near, pack: name, signIn, title, url } = given;
	if (name !== undefined) {
		const pack = packFor(packs, given);
		const rest = pack?.rest;
		// Only an address of one's own can be in one's own network, and only once the person confirmed it.
		if (!pack || !rest || (near && rest.server.url !== undefined))
			throw invalid("args", "connections: this can't be added");
		const href = restUrl(rest, url, near === true);
		return {
			service: idOf(href),
			title: pack.title,
			url: href,
			from: "",
			...entryOf(pack),
			pack: pack.name,
			...(near ? { near } : {}),
		};
	}
	const { href } = publicUrl(url);
	if (isBuiltIn(href) || !isKeyHeader(header)) throw invalid("args", "connections: this can't be added");
	return {
		service: idOf(href),
		// A second account comes with the first one's name, which may be from before the pack had one.
		title: packFor(packs, { url: href })?.title ?? (plain(title, 80) || hostOf(href)),
		url: href,
		from: plain(from, 200),
		signIn,
		header,
	};
}

/** Whether `person` signed in to a row's account with a client of its own, which other sign-ins to it can use too. */
const hasKey = (row: AccountRow, provider: ProviderId, person: PersonId): boolean => {
	const known = builtIn(row.service);
	const theirs = row.owner === person || row.by === person;
	return known !== undefined && SERVICES[known].provider === provider && row.ownKey === true && theirs;
};

/** A client to sign in with. `own`: for one Google account alone. */
export interface KnownClient {
	readonly client: Client;
	readonly own: boolean;
}
/**
 * The client to sign in with to `account`, or to a new one at `address`: the one kept with that account, else the
 * person's for all accounts, else Pi's.
 */
export async function clientOf(
	provider: ProviderId,
	{ account, address, person }: { account?: AccountId; address?: string; person: PersonId },
	ctx: Context,
): Promise<KnownClient | undefined> {
	const book = await ctx.get(Book, {});
	const secrets = await ctx.get(Secrets, {});
	const again = account && (await book.read({ account }, ctx));
	const keyed = again
		? again.ownKey
			? again
			: undefined
		: address
			? (await book.accounts.all.page({}, 5000, ctx)).items.find(
					(row) => hasKey(row, provider, person) && row.token !== "" && sameGoogle(row.name, address),
				)
			: undefined;
	if (keyed?.token) {
		const thing = secretThing(keyed.place, await personalThing(ctx));
		const { client } = await withSecret(secrets, { thing, token: keyed.token }, decode, ctx);
		return { client, own: true };
	}
	const all = (await book.clients.all.page({}, 1000, ctx)).items;
	const of = (whose: PersonId | "") => all.find((one) => one.provider === provider && one.person === whose);
	const token = (of(person) ?? of(""))?.token;
	if (!token) return undefined;
	const kept = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes)) as Client;
	return { client: await withSecret(secrets, { thing: await personalThing(ctx), token }, kept, ctx), own: false };
}

const addressOf = (text: string): string => {
	try {
		return publicUrl(text).href;
	} catch {
		return "";
	}
};

/** The app an account was signed in with: signing in again needs no new one. */
export async function appOf(account: AccountId, ctx: Context): Promise<OfApp | undefined> {
	const row = await (await ctx.get(Book, {})).read({ account }, ctx);
	if (!row?.token) return undefined;
	const thing = secretThing(row.place, await personalThing(ctx));
	const kept = (bytes: Uint8Array) => {
		const all = JSON.parse(new TextDecoder().decode(bytes)) as AddedCredential;
		return "app" in all && all.app ? { app: all.app, sends: all.sends === true } : undefined;
	};
	return withSecret(await ctx.get(Secrets, {}), { thing, token: row.token }, kept, ctx);
}

/** `place` and `owner` say which accounts these are, `person` who acts: nothing here reaches another's. */
export function managing(
	self: Pick<Self<PiRoamPrincipal>, "get" | "derive" | "liveQuery" | "registry">,
	{
		owner,
		person,
		place,
		workspace,
	}: { place: PlaceId; workspace: WorkspaceId | ""; owner: PersonId | ""; person: () => PersonId },
) {
	const book = self.get(Book, {});
	const accounts = self.get(Accounts, { place });
	const known = self.registry(Packs);
	const written = self.get(Written, {});
	const connectors = self.liveQuery(written.connectors.all, {}, { first: 5000 });
	/** The packs for these accounts, with the connectors agents wrote for them. */
	const packsNow = async (ctx: Context) => packsFor(known.value, await connectorsNow(ctx), { place, owner });
	const own = async (account: AccountId, ctx: Context): Promise<AccountRow> => {
		const row = await book.read({ account }, ctx);
		if (!row || row.place !== place || row.owner !== owner) throw invalid("args", "connections: no such account");
		return row;
	};
	/** One that isn't waiting for its owner. */
	const active = async (account: AccountId, ctx: Context): Promise<AccountRow> => {
		const row = await own(account, ctx);
		if (!row.claimed) throw invalid("args", "connections: whoever signed in has to do it again first");
		return row;
	};
	const signIns = (ctx: Context) => ctx.get(SignIns, { person: person() });
	/** A place keeps a connector an agent wrote only as long as an account there uses it. */
	const sweep = async (ctx: Context) => {
		if (owner !== "") return;
		const rows = await connectorsNow(ctx);
		const there = ofWhom(rows, { place, owner });
		if (there.length === 0) return;
		const all = await accountsNow(ctx);
		for (const { name } of there)
			if (usedBy(all, known.value, rows, { place, owner }, name).length === 0)
				await written.remove({ place, owner, name }, ctx);
	};
	const methods = {
		setRule: async ({ account, kind, rule }: { account: AccountId; kind: WorkingKind; rule: Rule }, ctx: Context) => {
			const { service } = await active(account, ctx);
			const known = builtIn(service);
			if (!known || !rulesFor(kind).includes(rule) || !kindsOf(known).includes(kind))
				throw invalid("args", "connections: this rule can't be set");
			await book.setRules({ account, rules: { [kind]: rule } }, ctx);
			return null;
		},
		setToolRule: async (args: { account: AccountId; tools: string[]; rule: Rule }, ctx: Context) => {
			await active(args.account, ctx);
			return accounts.setToolRule(args, ctx);
		},
		setStandard: async ({ account }: { account: AccountId }, ctx: Context) => {
			await active(account, ctx);
			await book.setStandard({ account }, ctx);
			return null;
		},
		search: ({ words }: { words: string }, ctx: Context) => search(words, ctx.abortSignal),
		look: async (
			{
				found,
				name = "",
				pack,
				url,
			}: { url: string; found?: Parameters<typeof lookAt>[1]; pack?: string; name?: string },
			ctx: Context,
		): Promise<Offer> => {
			const packs = await packsNow(ctx);
			if (pack === undefined) {
				// A pack that knows how to get in there also knows the address, such as the one that only reads.
				const at = packFor(packs, { url: addressOf(url) });
				const offer = await lookAt(
					(at?.app || at?.key || at?.scopes) && at.mcp ? at.mcp : url,
					found,
					ctx.abortSignal,
				);
				// The pack's name for it is a checked one.
				const known = packFor(packs, { url: offer.added.url });
				if (!known) {
					const title = plain(name, 80) || offer.added.title;
					return { ...offer, added: { ...offer.added, title } };
				}
				const added = { ...offer.added, title: known.title };
				// Its server wants an app registered there, and takes the key the pack helps to make as well.
				if (known.key && (added.signIn === "app" || offer.unfit === "ownApp"))
					return { added: { ...added, signIn: "key", header: BEARER }, unfit: "" };
				return { ...offer, added };
			}
			const known = packFor(packs, { pack, url });
			if (!known?.rest) throw invalid("args", "connections: no such service");
			return lookAtRest(url, known, ctx.abortSignal);
		},
		add: async (given: Added, ctx: Context) => {
			const added = checked(given, await packsNow(ctx));
			if (added.signIn !== "none") throw invalid("args", "connections: this one needs a sign-in");
			const account = await book.add({ place, owner, by: person(), added }, ctx);
			await (await signIns(ctx)).opened({ place, workspace, service: added.service, account }, ctx);
			return account;
		},
		reconnect: async ({ account }: { account: AccountId }, ctx: Context) => {
			await active(account, ctx);
			return accounts.reconnect({ account }, ctx);
		},
		startSignIn: async (
			{
				account,
				added,
				address,
				another,
				everyone,
				method,
				service,
			}: {
				service: ServiceId;
				account?: AccountId;
				added?: Added;
				another?: boolean;
				address?: string;
				everyone?: boolean;
				method: SignInMethod;
			},
			ctx: Context,
		) => {
			const at = { place, workspace, owner, method, ...(everyone ? { everyone } : {}) };
			if (account !== undefined) {
				if ((await active(account, ctx)).service !== service) throw invalid("args", "connections: no such account");
				return (await signIns(ctx)).start({ ...at, service, account }, ctx);
			}
			if (builtIn(service))
				return (await signIns(ctx)).start({ ...at, service, ...(address ? { address } : {}) }, ctx);
			if (!added) throw invalid("args", "connections: add this service first");
			const known = checked(added, await packsNow(ctx));
			const there = (await book.accounts.ofPlace.page({ place }, 1000, ctx)).items;
			if (!another && there.some((one) => one.claimed && one.owner === owner && one.service === known.service))
				throw problem("alreadyThere");
			return (await signIns(ctx)).start({ ...at, service: known.service, added: known }, ctx);
		},
		disconnect: async ({ account }: { account: AccountId }, ctx: Context) => {
			await own(account, ctx);
			await dropSecrets(await book.remove({ account }, ctx), ctx);
			await (await ctx.get(Log, {})).forgetAccount({ account }, ctx);
			await sweep(ctx);
			return null;
		},
	};
	const everyClient = self.liveQuery(book.clients.all, {}, { first: 1000 });
	const clients = (who: PersonId | ""): Watchable<ProviderId[]> =>
		self.derive([everyClient], ([{ rows }]) => [
			...new Set(rows.flatMap(({ person, provider }) => (person === "" || person === who ? [provider] : []))),
		]);
	const everyAccount = self.liveQuery(book.accounts.all, {}, { first: 5000 });
	const keys = (who: PersonId): Watchable<{ provider: ProviderId; address: string }[]> =>
		self.derive([everyAccount], ([{ rows }]) =>
			PROVIDER_IDS.flatMap((provider) => {
				const names = rows.filter((row) => row.token !== "" && hasKey(row, provider, who)).map(({ name }) => name);
				return [...new Set(names)].map((address) => ({ provider, address }));
			}),
		);
	return { accounts, book, clients, connectors, keys, known, methods, own, packsNow, sweep };
}

export const mustBePerson = (caller: PiRoamPrincipal | { readonly kind: string; readonly person?: PersonId }) => {
	if (caller.kind !== "person" || !("person" in caller) || !caller.person)
		throw forbidden("connections: only a person signs in");
	return caller.person;
};
export { PERSONAL };
