import {
	allow,
	type Ctx,
	constant,
	contribute,
	defineFacet,
	deny,
	epochNow,
	forbidden,
	invalid,
	type PersonId,
	type PiRoamPrincipal,
} from "@earendil-works/pi-roam/v1";
import { OneThing, PersonsRemoved, serveRequestTypes, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { CredentialFlows } from "@earendil-works/pi-roam/v1/server/auth";
import { SessionRemoved } from "@earendil-works/pi-roam/v1/server/sessions";
import { type AccountId, KEPT_LINES } from "./activity.ts";
import { ConnectorRequest } from "./connector.ts";
import { Packs } from "./contract.server.ts";
import { ConnectionsKind, Mine, OwnChat, PERSONAL_NAME, PersonalKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { PACKS } from "./packs/files.ts";
import { ApprovalRequest, ConnectRequest, ConsentRequest } from "./requests.ts";
import { decide, offWhenShared } from "./rules.ts";
import { Accounts, serveAccounts } from "./server/account.ts";
import { Alone, serveAlone } from "./server/alone.ts";
import { type AccountRow, Book, PERSONAL, type PlaceId, serveBook } from "./server/book.ts";
import { EARLIER, serveEarlier } from "./server/earlier.ts";
import { Log, serveLog } from "./server/log.ts";
import { appOf, clientOf, managing } from "./server/manage.ts";
import { byHost, type Pack, packFor, servicesOf } from "./server/packs.ts";
import { copySecret, dropSecrets, Loosened, runs, serveSecrets } from "./server/secret.ts";
import { connectSignIn } from "./server/sign-in.ts";
import { mayEdit, SignIns, serveSignIns } from "./server/sign-ins.ts";
import { accountsNow, connectorsNow, suggest, switchOff, usedBy } from "./server/suggest.ts";
import {
	ofWhom,
	packIn,
	packsFor,
	reviewOf,
	sameAddresses,
	serveWritten,
	type Whose,
	Written,
} from "./server/written.ts";
import { connectionsPlugin } from "./stored.ts";

/** What earlier versions named the thing personal accounts hang on. */
const EARLIER_NAME = "Personal connections";
/** The most lines shown at once. */
const SHOWN = 5 * KEPT_LINES;

export default defineFacet((host, facet) => {
	serveRequestTypes(facet, [ApprovalRequest, ConsentRequest, ConnectRequest, ConnectorRequest]);
	host.serve(Packs, { compose: (table, context) => byHost(table, context, PACKS) });
	facet.contribute(Packs, PACKS);
	serveLog(host);
	serveBook(host);
	serveWritten(host);
	serveSecrets(host);
	serveAlone(host);
	serveEarlier(host);
	serveAccounts(host);
	serveSignIns(host);
	contribute(host, connectionsPlugin.id("forget"), (self) => {
		const log = self.get(Log, {});
		const book = self.get(Book, {});
		const loosened = self.get(Loosened, {});
		const written = self.get(Written, {});
		self.contribute(SessionRemoved, async (session, ctx) => {
			await log.forgetSession({ session }, ctx);
			await written.forgetSession({ session }, ctx);
		});
		self.contribute(PersonsRemoved, async (persons, ctx) => {
			for (const person of persons) {
				await loosened.drop(await book.forgetPerson({ person }, ctx), ctx);
				await log.forgetPerson({ person }, ctx);
				await written.forgetPerson({ person }, ctx);
			}
		});
	});

	contribute(host, connectionsPlugin.id("name"), (self) => {
		const { thing } = self.get(OneThing, { kind: PersonalKind.name });
		const name = async (ctx: Ctx<PiRoamPrincipal>) => {
			const things = await ctx.get(Things, {});
			// A name somebody gave it stays.
			if (thing.value !== "" && (await things.nameOf({ thing: thing.value }, ctx)) === EARLIER_NAME)
				await things.rename({ thing: thing.value, name: PERSONAL_NAME }, ctx);
		};
		self.on(thing, (_now, ctx) => name(ctx));
		self.onLive(name);
	});
	contribute(host, connectionsPlugin.id("sign-in"), (self) => {
		const packs = self.registry(Packs);
		self.contribute(CredentialFlows, [
			connectSignIn(
				clientOf,
				async (account, ctx) => (await (await ctx.get(Book, {})).read({ account }, ctx))?.name ?? "",
				async (account, service, ctx) => {
					const row = await (await ctx.get(Book, {})).read({ account }, ctx);
					return row ? decide({ [service]: row.rules }, service, "send").rule === "ask" : false;
				},
				async (account, ctx) => (await (await ctx.get(Book, {})).read({ account }, ctx))?.added ?? undefined,
				appOf,
				async (added, whose, ctx) => packFor(packsFor(packs.value, await connectorsNow(ctx), whose), added),
			),
		]);
	});

	/** Moves an account to another place, its secret first: until it is written down there, the old one counts. */
	const move = async (
		{ account, owner, place, token }: { account: AccountId; owner: PersonId | ""; place: PlaceId; token: string },
		from: PlaceId,
		ctx: Ctx<PiRoamPrincipal>,
	) => {
		const book = await ctx.get(Book, {});
		const copy = token === "" ? "" : await copySecret({ place: from, token }, place, ctx);
		try {
			await dropSecrets(await book.move({ account, owner, place, token: copy }, ctx), ctx);
		} catch (error) {
			if (copy !== "") await dropSecrets([{ place, token: copy }], ctx);
			throw error;
		}
	};

	/** Lets the connector `row`'s account is used through in at `to`, before the account goes there. */
	const bring = async (
		row: AccountRow,
		to: Whose & { readonly by: PersonId },
		known: ReadonlyMap<string, Pack>,
		ctx: Ctx<PiRoamPrincipal>,
	) => {
		const rows = await connectorsNow(ctx);
		const pack = row.added ? packFor(packsFor(known, rows, row), row.added) : undefined;
		const from = pack?.written && ofWhom(rows, row).find(({ name }) => name === pack.name);
		if (!pack || !from) return;
		const there = ofWhom(rows, to).find(({ name }) => name === pack.name);
		if (!there) {
			const { by, owner, place } = to;
			return void (await (await ctx.get(Written, {})).put({ ...from, place, owner, by, since: epochNow() }, ctx));
		}
		if (there.print === from.print) return;
		// Nobody who uses it there said yes to another version of it.
		const other = packIn(there);
		if (to.owner === "" || !other || !sameAddresses(other, pack))
			throw forbidden("connections: another version of this connector is there", {
				message: messages.message("otherVersion"),
			});
		await switchOff([row], other, ctx);
	};

	thingServer(host, ConnectionsKind, {
		values: EARLIER,
		deleted: async (thing, ctx) => {
			await (await ctx.get(Book, {})).clear({ place: thing }, ctx);
			await (await ctx.get(Log, {})).clear({ connections: thing }, ctx);
			await (await ctx.get(Written, {})).clear({ place: thing }, ctx);
		},
		implement: ({ caller, self, thing, workspace }) => {
			const person = () => {
				if (caller.kind !== "person") throw forbidden("connections: only a person signs in");
				return caller.person;
			};
			const { accounts, clients, known, methods, own, sweep } = managing(self, {
				place: thing,
				workspace,
				owner: "",
				person,
			});
			const log = self.get(Log, {});
			return {
				...methods,
				connections: () => accounts.connections,
				shut: () => self.derive([accounts.connections], () => false),
				// A person says yes for themselves alone.
				suggests: () => constant(false),
				suggest: async () => {
					throw forbidden("connections: connectors are suggested to a person");
				},
				clients: () => clients(caller.kind === "person" ? caller.person : ""),
				activity: () =>
					self.derive(
						[self.liveQuery(log.lines.ofThing, { connections: thing }, { first: SHOWN })],
						([{ rows }]) => [...rows],
					),
				call: (call, ctx) =>
					accounts.call(
						{
							by: {
								who: caller.kind,
								id: caller.kind === "person" ? caller.person : "",
								session: caller.kind === "agent" ? caller.session : "",
							},
							call,
						},
						ctx,
					),
				skill: (args, ctx) => accounts.skill(args, ctx),
				takeBack: async ({ account }, ctx) => {
					const row = await own(account, ctx);
					if (!row.claimed || row.by !== person())
						throw forbidden("connections: only whoever signed in can take an account back");
					const to = { owner: person(), place: PERSONAL } as const;
					await bring(row, { ...to, by: person() }, known.value, ctx);
					await move({ account, ...to, token: row.token }, thing, ctx);
					await sweep(ctx);
					return null;
				},
			};
		},
	});

	thingServer(host, PersonalKind, {
		implement: ({ caller, self }) => {
			const accounts = self.get(Accounts, { place: PERSONAL });
			const alone = caller.kind === "agent" ? self.get(Alone, { session: caller.session }) : undefined;
			const written = self.get(Written, {});
			const switches = self.liveQuery(written.switches.all, {}, { first: 10 });
			const on = self.derive([switches], ([{ rows }]) => rows.some(({ on }) => on));
			const packs = self.registry(Packs);
			return {
				connections: () =>
					alone
						? self.derive([accounts.connections, alone.person], ([all, person]) =>
								person === "" ? [] : all.filter(({ owner }) => owner === person),
							)
						: constant([]),
				shut: () =>
					alone
						? self.derive(
								[accounts.connections, alone.person, alone.open],
								([all, person, open]) =>
									person === "" && all.some(({ owner }) => owner !== "" && open.includes(owner)),
							)
						: constant(false),
				call: (call, ctx) => {
					if (caller.kind !== "agent") throw forbidden("connections: only an agent calls");
					return accounts.call({ by: { who: "agent", id: "", session: caller.session }, call }, ctx);
				},
				skill: (args, ctx) => accounts.skill(args, ctx),
				suggests: () => on,
				suggest: async (suggestion, ctx) => {
					if (caller.kind !== "agent") throw forbidden("connections: only an agent suggests");
					return suggest(suggestion, caller.session, packs.value, ctx);
				},
				suggesting: () => on,
				setSuggesting: async ({ on }, ctx) => {
					if (caller.kind !== "person") throw forbidden("connections: only a person decides this");
					await written.setOn({ on }, ctx);
					return null;
				},
			};
		},
	});

	host.serve(
		OwnChat,
		({ session }, _principal, { person }, self) => ({
			own: self.derive([self.get(Alone, { session }).person], ([alone]) => alone === person),
		}),
		{ admit: onlyPersons },
	);

	host.serve(
		Mine,
		(_params, _principal, { person }, self) => {
			const { accounts, clients, connectors, keys, known, methods, own, packsNow } = managing(self, {
				place: PERSONAL,
				workspace: "",
				owner: person,
				person: () => person,
			});
			const log = self.get(Log, {});
			const switches = self.liveQuery(self.get(Written, {}).switches.all, {}, { first: 10 });
			return {
				...methods,
				suggesting: self.derive([switches], ([{ rows }]) => rows.some(({ on }) => on)),
				thing: self.derive([self.get(OneThing, { kind: PersonalKind.name }).thing], ([thing]) => thing as never),
				connections: self.derive([accounts.connections], ([all]) => all.filter(({ owner }) => owner === person)),
				clients: clients(person),
				keys: keys(person),
				activity: self.derive(
					[self.liveQuery(log.lines.ofOwner, { owner: person }, { first: SHOWN })],
					([{ rows }]) => [...rows],
				),
				services: self.derive([known, connectors], ([known, { rows }]) =>
					servicesOf(packsFor(known, rows, { place: PERSONAL, owner: person })),
				),
				written: self.derive([connectors, known, accounts.connections], ([{ rows }, known, all]) => {
					const whose = { place: PERSONAL, owner: person } as const;
					const packs = packsFor(known, rows, whose);
					return ofWhom(rows, whose).flatMap((row) => {
						const pack = packIn(row);
						if (!pack) return [];
						const used = all.some(
							({ added, owner }) => owner === person && added && packFor(packs, added)?.name === row.name,
						);
						const { files, name, since } = row;
						return [{ name, since, used, files, review: reviewOf(files, pack) }];
					});
				}),
				removeConnector: async ({ name }, ctx) => {
					const whose = { place: PERSONAL, owner: person } as const;
					if (usedBy(await accountsNow(ctx), known.value, await connectorsNow(ctx), whose, name).length > 0)
						throw invalid("args", "connections: an account uses this connector");
					await (await ctx.get(Written, {})).remove({ ...whose, name }, ctx);
					return null;
				},
				signIn: self.get(SignIns, { person }).now,
				seen: async (args, ctx) => (await ctx.get(SignIns, { person })).seen(args, ctx),
				share: async ({ account, thing, workspace }, ctx) => {
					const row = await own(account, ctx);
					if (!(await mayEdit({ person, thing, workspace }, ctx)))
						throw forbidden("connections: you can't share with this place");
					const pack = row.added ? packFor(await packsNow(ctx), row.added) : undefined;
					if (pack?.written !== undefined && !(await runs(workspace, person, ctx)))
						throw forbidden("connections: only an Admin lets this connector in there", {
							message: messages.message("adminShares"),
						});
					await bring(row, { owner: "", place: thing, by: person }, known.value, ctx);
					// Others would answer for it there: that is a choice of its own.
					const rules = offWhenShared(row.service, row.rules);
					if (Object.keys(rules).length > 0) await (await ctx.get(Book, {})).setRules({ account, rules }, ctx);
					await move({ account, owner: "", place: thing, token: row.token }, PERSONAL, ctx);
					return null;
				},
			};
		},
		{ admit: onlyPersons },
	);
});

const NOT_PERSON = deny("connections: only a person has accounts of their own");
const onlyPersons = (_params: unknown, principal: PiRoamPrincipal) =>
	constant(principal.kind === "person" ? allow({ person: principal.person }) : NOT_PERSON);
