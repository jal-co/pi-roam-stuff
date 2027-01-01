import { allow, constant, defineFacet, deny } from "@earendil-works/pi-roam/v1";
import { admitOwner, thingServer } from "@earendil-works/pi-roam/v1/server";
import { SessionRemoved } from "@earendil-works/pi-roam/v1/server/sessions";
import { serveLookBack } from "./back.ts";
import { FrictionKind, Log } from "./contract.ts";
import { Reports } from "./own.ts";
import { serveStore, Store } from "./store.ts";

export default defineFacet((host, facet) => {
	thingServer(host, FrictionKind, { implement: () => ({}) });
	serveStore(host);
	serveLookBack(host);
	facet.contribute(SessionRemoved, async (session, ctx) => {
		await (await ctx.get(Store, {})).forget({ session }, ctx);
	});
	host.serve(
		Log,
		(_params, _principal, _admitted, self) => {
			const store = self.get(Store, {});
			return {
				problems: store.problems,
				unchecked: store.unchecked,
				examples: (args, ctx) => store.examples(args, ctx),
				settle: (args, ctx) => store.settle(args, ctx),
			};
		},
		{ admit: admitOwner },
	);
	host.serve(
		Reports,
		(_params, _principal, { session }, self) => {
			const store = self.get(Store, {});
			return {
				next: ({ conversation }, ctx) => store.next({ session, conversation }, ctx),
				known: (_args, ctx) => store.known({}, ctx),
				report: async ({ unchecked, ...report }, ctx) => {
					await store.report({ session, ...report }, ctx);
					if (unchecked !== undefined) await store.noteUnchecked({ why: unchecked }, ctx);
					return null;
				},
			};
		},
		{
			admit: (_params, principal) => constant(principal.kind === "worker" ? allow({ session: principal.session }) : deny("friction: sessions' workers only")),
		},
	);
});
