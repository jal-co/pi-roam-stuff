// Looks back at a chat with Autoretro as the Pi's owner, whose Retros keep the report, and puts what it found on the list.
// Whatever goes wrong here ends the look back and is no reason to keep the chat: `start` says no and `over` says yes.
import { type Ctx, type FacetHost, type PiRoamPrincipal, reportError, type SessionId, until, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { LookBack } from "./look-back.ts";
import { Matching } from "./own.ts";
import { findingsIn } from "./report.ts";
import { Retros } from "./retros.ts";
import { Store } from "./store.ts";

/** A chat's worker may not come up. */
const ANSWER_MS = 30_000;
/** Autoretro may be missing: on this server it is there at once, or not at all. */
const THERE_MS = 3_000;

const retrosOf = (ctx: Ctx<PiRoamPrincipal>) => ctx.get(Retros, {}, { readyTimeout: THERE_MS });

export function serveLookBack(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(LookBack, (_params, self) => {
		const store = self.get(Store, {});
		const things = self.get(Things, {});
		const runtime = self.registry(ServerRuntime);
		const asOwner = async <T>(work: (retros: Awaited<ReturnType<typeof retrosOf>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>, ctx: Ctx<PiRoamPrincipal>): Promise<T> => {
			const timeout = AbortSignal.timeout(ANSWER_MS);
			const signal = ctx.abortSignal === undefined ? timeout : AbortSignal.any([ctx.abortSignal, timeout]);
			const principal: PiRoamPrincipal = { kind: "person", person: await things.owner({}, ctx), name: "" };
			return runtime.value.host.root(async (at) => work(await retrosOf(at), at), withAbortSignal(signal, ctx), { principal });
		};
		/** Which known problem each of `found` is one more of. */
		const match = async (session: SessionId, found: readonly string[], ctx: Ctx<PiRoamPrincipal>) => {
			const known = await store.known({}, ctx);
			if (known.length === 0) return [];
			return runtime.value.host.root(async (root) => (await root.get(Matching, { session })).match({ known: [...known], found: [...found] }, root), ctx).catch(() => []);
		};
		return {
			start: async ({ session }, ctx) => {
				try {
					await asOwner((retros, at) => retros.start({ session, archive: false }, at), ctx);
					return true;
				} catch {
					return false;
				}
			},
			over: async ({ session, since }, ctx) => {
				try {
					const text = await asOwner(async (retros, at) => {
						// The newest are on its first page.
						const report = (await until(retros.reports, () => true, at)).rows.find((each) => each.session === session && each.startedAt >= since);
						if (report?.state === "running") return undefined;
						return report === undefined || report.state === "failed" ? "" : (await retros.read({ report: report.report }, at)).text;
					}, ctx);
					if (text === undefined) return false;
					const found = findingsIn(text);
					if (found.length === 0) return true;
					const same = await match(session, found.map(({ title }) => title), ctx);
					const at = Date.now();
					await store.add(
						{ session, seen: found.map(({ title, detail }, n) => ({ kind: "retro" as const, subject: title, detail, entry: 0, at, ...(same[n] == null ? {} : { known: same[n] }) })) },
						ctx,
					);
				} catch (error) {
					ctx.abortSignal?.throwIfAborted();
					reportError("friction: a look back's report isn't on the list", error, ctx);
				}
				return true;
			},
		};
	});
}
