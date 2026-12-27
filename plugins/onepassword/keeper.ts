// Serves `Keeper`: 1Password's items and values, read with the owner's sign-in, and what people allowed.
import { type Ctx, epochNow, type FacetHost, invalid, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { makeThing, ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { Secrets, withSecret } from "@earendil-works/pi-roam/v1/server/secrets";
import { AccountKind, type FieldRow, type ItemRef, type ItemRow, type PageItem, type PageState, type Wanted } from "./contract.ts";
import { allow, missingOf, setAlways, spend, takeBack, unset } from "./grants.ts";
import { fieldOf, itemOf, listItems, OpFailed, readFields } from "./op.ts";
import { type Kept, Keeper, KeptDocument } from "./own.server.ts";
import { onePasswordPlugin } from "./plugin.ts";

/** A list read this long ago is read again: a service account's reads are counted. */
const LIST_MS = 5 * 60_000;

const no = (why: string) => invalid("args", `1Password: ${why}`);
const rowOf = ({ vault, item, title, vaultName, category }: PageItem): ItemRow => ({ vault, item, title, vaultName, category });
const bare = ({ id, label, kind }: FieldRow): FieldRow => ({ id, label, kind });

export function serveKeeper(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		Keeper,
		(_params, self) => {
			const kept = self.document(KeptDocument);
			const runtime = self.registry(ServerRuntime);
			let list: { readonly at: number; readonly items: PageItem[] } | undefined;

			const change = (edit: (draft: Kept) => void, ctx: Ctx<PiRoamPrincipal>) =>
				self.tx(async (tx) => edit(await tx.draft(kept)), ctx);
			const asServer = <T>(run: (server: Ctx<PiRoamPrincipal>) => Promise<T>, ctx: Ctx<PiRoamPrincipal>) =>
				runtime.value.host.root(run, ctx);

			const signInToken = async (ctx: Ctx<PiRoamPrincipal>): Promise<string | undefined> => {
				const { account } = kept.value;
				if (account === null) return process.env.OP_SERVICE_ACCOUNT_TOKEN || undefined;
				return asServer(
					async (server) => withSecret(await server.get(Secrets, {}), account, (bytes) => new TextDecoder().decode(bytes), server),
					ctx,
				);
			};
			const listing = async (fresh: boolean, ctx: Ctx<PiRoamPrincipal>): Promise<PageItem[]> => {
				if (fresh || list === undefined || Date.now() - list.at > LIST_MS) list = { at: Date.now(), items: await listItems(await signInToken(ctx)) };
				return list.items;
			};
			const items = async (fresh: boolean, ctx: Ctx<PiRoamPrincipal>) => (await listing(fresh, ctx)).map(rowOf);
			/** An item an agent named. One made a moment ago isn't in the list yet, so a miss reads it again. */
			const find = async (name: string, ctx: Ctx<PiRoamPrincipal>): Promise<ItemRow> => {
				let found = itemOf(await items(false, ctx), name);
				if (typeof found === "string") found = itemOf(await items(true, ctx), name);
				if (typeof found === "string") throw no(found);
				return found;
			};
			const findAll = async (wanted: readonly Wanted[], ctx: Ctx<PiRoamPrincipal>) => {
				const rows: ItemRow[] = [];
				for (const { item } of wanted) rows.push(await find(item, ctx));
				return rows;
			};

			const state = async (fresh: boolean, ctx: Ctx<PiRoamPrincipal>): Promise<PageState> => {
				const { account, askFirst, always } = kept.value;
				const page = { own: account !== null, askFirst, always };
				try {
					return { ...page, trouble: null, items: await listing(fresh, ctx) };
				} catch (error) {
					if (!(error instanceof OpFailed)) throw error;
					return { ...page, trouble: error.trouble, items: [] };
				}
			};
			const dropAccount = async (account: Kept["account"], server: Ctx<PiRoamPrincipal>) => {
				if (account === null) return;
				await (await server.get(Secrets, {})).remove(account, server).catch(() => {});
				await (await server.get(Things, {})).remove({ thing: account.thing }, server).catch(() => {});
			};

			return {
				search: async ({ query }, ctx) => {
					const words = query.toLowerCase().split(/\s+/).filter(Boolean);
					return (await items(false, ctx)).filter(({ title, vaultName }) => {
						const text = `${title} ${vaultName}`.toLowerCase();
						return words.every((word) => text.includes(word));
					});
				},
				fields: async ({ item }, ctx) => {
					const row = await find(item, ctx);
					return { item: row, fields: (await readFields(row, await signInToken(ctx))).map(bare) };
				},
				fieldsOf: async (ref: ItemRef, ctx) => (await readFields(ref, await signInToken(ctx))).map(bare),
				missing: async ({ session, wanted, command }, ctx) => missingOf(kept.value, session, command, await findAll(wanted, ctx), epochNow()),
				take: async ({ session, wanted, command }, ctx) => {
					const rows = await findAll(wanted, ctx);
					const refuse = () => no("a person hasn't allowed this for this command");
					if (missingOf(kept.value, session, command, rows, epochNow()).length > 0) throw refuse();
					const token = await signInToken(ctx);
					const read = new Map<string, Awaited<ReturnType<typeof readFields>>>();
					const values: string[] = [];
					for (const [at, row] of rows.entries()) {
						const fields = read.get(row.item) ?? (await readFields(row, token));
						read.set(row.item, fields);
						const field = fieldOf(fields, wanted[at]!.field);
						if (typeof field === "string") throw no(`"${row.title}": ${field}`);
						values.push(field.value);
					}
					// Used up last: a wrong field or no network doesn't cost the person a second yes.
					let spent = false;
					await change((draft) => {
						spent = spend(draft, session, command, rows, epochNow());
					}, ctx);
					if (!spent) throw refuse();
					return values;
				},
				read: async ({ reference }, ctx) => {
					const [vault, name, ...rest] = reference.replace(/^op:\/\//, "").split("/");
					const of = (all: readonly ItemRow[]) => all.find((row) => (row.vault === vault || row.vaultName === vault) && (row.item === name || row.title === name));
					const row = of(await items(false, ctx)) ?? of(await items(true, ctx));
					if (row === undefined) throw no("no item has this reference");
					const field = fieldOf(await readFields(row, await signInToken(ctx)), rest.at(-1));
					if (typeof field === "string") throw no(`"${row.title}": ${field}`);
					return field.value;
				},
				allow: async ({ session, how, command, items: rows }, ctx) => {
					await change((draft) => allow(draft, how, session, command, rows, epochNow()), ctx);
					return null;
				},
				takeBack: async ({ session, how, command, items: rows }, ctx) => {
					await change((draft) => takeBack(draft, how, session, command, rows), ctx);
					return null;
				},
				askFirst: async () => kept.value.askFirst,
				overview: ({ fresh }, ctx) => state(fresh, ctx),
				signIn: async ({ token: pasted }, ctx) => {
					const token = pasted.trim();
					// Tried before it is kept: a wrong one leaves the sign-in as it was.
					let read: PageItem[];
					try {
						read = await listItems(token);
					} catch (error) {
						if (!(error instanceof OpFailed)) throw error;
						return { ...(await state(false, ctx)), trouble: error.trouble };
					}
					const before = kept.value.account;
					await asServer(async (server) => {
						const things = await server.get(Things, {});
						const by = { kind: "plugin", plugin: onePasswordPlugin.name } as const;
						const { thing } = await makeThing(things, AccountKind, { workspace: await things.pi({}, server), name: "1Password", input: {}, by }, server);
						const bytes = new TextEncoder().encode(token);
						const secret = await (await server.get(Secrets, {})).put({ thing, value: bytes }, server).finally(() => bytes.fill(0));
						await change((draft) => {
							draft.account = { thing, token: secret };
						}, server);
						await dropAccount(before, server);
					}, ctx);
					list = { at: Date.now(), items: read };
					return state(false, ctx);
				},
				signOut: async (_args, ctx) => {
					const before = kept.value.account;
					await change((draft) => {
						draft.account = null;
					}, ctx);
					list = undefined;
					await asServer((server) => dropAccount(before, server), ctx);
					return state(false, ctx);
				},
				setAskFirst: async ({ on }, ctx) => {
					await change((draft) => {
						draft.askFirst = on;
					}, ctx);
					return state(false, ctx);
				},
				setAlways: async ({ ref, on }, ctx) => {
					const row = on ? (await items(false, ctx)).find(({ vault, item }) => item === ref.item && vault === ref.vault) : undefined;
					await change((draft) => {
						if (!on) unset(draft, ref);
						else if (row !== undefined) setAlways(draft, row, epochNow());
					}, ctx);
					return state(false, ctx);
				},
			};
		},
		{ untraced: true },
	);
}
