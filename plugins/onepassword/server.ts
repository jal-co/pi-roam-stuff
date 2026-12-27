// Who may ask what: the owner reads the page and allows, and a session's own worker searches and takes.
import {
	type Admission,
	allow,
	checkValue,
	constant,
	contribute,
	defineFacet,
	deny,
	invalid,
	type PiRoamPrincipal,
	Request,
	type SessionId,
	type Static,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { admitOwner, ServerRuntime, serveRequestTypes, thingServer } from "@earendil-works/pi-roam/v1/server";
import { AccountKind, Allow, Page, SecretsKind, Use, UseItem } from "./contract.ts";
import { serveKeeper } from "./keeper.ts";
import { messages } from "./messages.ts";
import { Keeper } from "./own.server.ts";
import { onePasswordPlugin } from "./plugin.ts";
import { ReadSecret } from "./read-secret.ts";

const WORKER: Admission<Record<never, never>> = allow({});
const NOT_WORKER = deny("onepassword: only this session's worker uses its secrets", messages.message("notWorker"));

const notOpen = () => invalid("args", "onepassword: the question is no longer open", { message: messages.message("notOpen") });

export default defineFacet((host, self) => {
	serveRequestTypes(self, [UseItem]);
	thingServer(host, AccountKind, { implement: () => ({}) });
	thingServer(host, SecretsKind, { implement: () => ({}) });
	serveKeeper(host);

	contribute(host, onePasswordPlugin.id("reader"), (self) => {
		const keeper = self.get(Keeper, {});
		const runtime = self.registry(ServerRuntime);
		self.contribute(ReadSecret, (reference, context) => runtime.value.host.root((server) => keeper.read({ reference }, server), context));
	});

	host.serve(
		Allow,
		(_params, _principal, _admitted, self) => {
			const keeper = self.get(Keeper, {});
			return {
				allow: async ({ request, how }, ctx) => {
					const asked = await ctx.get(Request, { request });
					try {
						const view = await withTicks(asked, "view")?.read({}, ctx);
						const respond = withTicks(asked, "respond");
						if (respond === undefined || !view || view.type !== UseItem.name || view.outcome !== null || !view.canAnswer) throw notOpen();
						if (checkValue(UseItem.input, view.input) !== undefined) throw notOpen();
						const { items, command } = view.input as Static<typeof UseItem.input>;
						const yes = { session: view.workspace as SessionId, how, command, items };
						// Kept before the answer, which wakes the command.
						await keeper.allow(yes, ctx);
						const outcome = await respond.answer({ answer: { allow: how } }, ctx).catch(async (error: unknown) => {
							await keeper.takeBack(yes, ctx);
							throw error;
						});
						if (outcome?.kind !== "resolved") {
							await keeper.takeBack(yes, ctx);
							throw notOpen();
						}
						return null;
					} finally {
						asked.release();
					}
				},
			};
		},
		{ admit: admitOwner, untraced: true },
	);

	host.serve(
		Page,
		(_params, _principal, _admitted, self) => {
			const keeper = self.get(Keeper, {});
			return {
				read: (args, ctx) => keeper.overview(args, ctx),
				signIn: (args, ctx) => keeper.signIn(args, ctx),
				signOut: (args, ctx) => keeper.signOut(args, ctx),
				setAskFirst: (args, ctx) => keeper.setAskFirst(args, ctx),
				setAlways: (args, ctx) => keeper.setAlways(args, ctx),
				fields: (args, ctx) => keeper.fieldsOf(args, ctx),
			};
		},
		{ admit: admitOwner, untraced: true },
	);

	host.serve(
		Use,
		({ session }, _principal, _admitted, self) => {
			const keeper = self.get(Keeper, {});
			return {
				search: (args, ctx) => keeper.search(args, ctx),
				fields: (args, ctx) => keeper.fields(args, ctx),
				missing: (args, ctx) => keeper.missing({ session, ...args }, ctx),
				take: (args, ctx) => keeper.take({ session, ...args }, ctx),
				askFirst: (_args, ctx) => keeper.askFirst({}, ctx),
			};
		},
		{
			admit: ({ session }, principal: PiRoamPrincipal) =>
				constant(principal.kind === "worker" && principal.session === session ? WORKER : NOT_WORKER),
			untraced: true,
		},
	);
});
