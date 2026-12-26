// Keeps what `LinearSetup` sets: a pasted key in Pi's vault, a 1Password reference and the folders in a document.
import { arr, BACKGROUND_CONTEXT, type Context, contribute, type Ctx, type FacetHost, invalid, nul, obj, type PiRoamPrincipal, type Static, str, union } from "@earendil-works/pi-roam/v1";
import { admitOwner, ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { Secrets, withSecret } from "@earendil-works/pi-roam/v1/server/secrets";
import { BoardId } from "./contract.ts";
import { type LinearState, LinearSetup, setupMethods, TeamFolder } from "./linear-setup.ts";
import { type Config, fileConfig, forgetKey, opRead, REFERENCE, setSetup, tryKey } from "./linear.ts";
import { commandPlugin } from "./plugin.ts";
import { ReadSecret } from "./read-secret.ts";

const Kept = obj({
	reference: str(),
	pasted: union([obj({ thing: BoardId, token: str() }), nul()]),
	/** An empty folder takes away the file's. */
	folders: arr(TeamFolder),
});
type Kept = Static<typeof Kept>;

const KeptDocument = commandPlugin.document("linear", {
	schema: Kept,
	version: 1,
	persist: true,
	checkpointWhen: () => true,
	initial: () => ({ reference: "", pasted: null, folders: [] }),
});

/** Each team's folder: the board's, else the file's. */
function foldersOf({ folders }: Pick<Kept, "folders">, file: Config | undefined): Record<string, string> {
	const all = { ...file?.repositories, ...Object.fromEntries(folders.map(({ team, folder }) => [team, folder])) };
	return Object.fromEntries(Object.entries(all).filter(([, folder]) => folder !== ""));
}

const Keeper = commandPlugin.local("linear-keeper", { version: 1, params: {}, members: setupMethods });

export function serveLinearSetup(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(ReadSecret, { compose: (table) => table[0]?.value });
	host.serve(
		Keeper,
		(_params, self) => {
			const kept = self.document(KeptDocument);
			const runtime = self.registry(ServerRuntime);
			const reader = self.registry(ReadSecret);
			const asServer = <T>(run: (server: Ctx<PiRoamPrincipal>) => Promise<T>, ctx: Context) => runtime.value.host.root(run, ctx);

			/** What `reference` names, by the 1Password plugin; without it, or its sign-in, by this server's own `op`. */
			const valueOf = async (reference: string) => {
				const read = reader.value;
				return read === undefined ? opRead(reference) : read(reference, BACKGROUND_CONTEXT).catch(() => opRead(reference));
			};
			setSetup({
				key: async () => {
					const { reference, pasted } = kept.value;
					if (pasted !== null)
						return asServer(
							async (server) => withSecret(await server.get(Secrets, {}), pasted, (bytes) => new TextDecoder().decode(bytes), server),
							BACKGROUND_CONTEXT,
						);
					const named = reference || (await fileConfig())?.tokenRef;
					return named ? valueOf(named) : undefined;
				},
				folders: async () => foldersOf(kept.value, await fileConfig()),
			});

			const state = async (): Promise<LinearState> => {
				const { reference, pasted, folders } = kept.value;
				const file = await fileConfig().catch(() => undefined);
				const named = reference || (file?.tokenRef ?? "");
				return {
					key: pasted !== null ? "pasted" : reference !== "" ? "reference" : named !== "" ? "file" : "none",
					reference: pasted === null ? named : "",
					folders: Object.entries(foldersOf({ folders }, file)).map(([team, folder]) => ({ team, folder })),
				};
			};
			return {
				read: () => state(),
				save: async ({ board, reference, pasted, folders }, ctx) => {
					const wrong = folders.find(({ folder }) => !/^(\/|~(\/|$))/.test(folder));
					if (wrong) throw invalid("args", `${wrong.team}'s folder must be a full path, or start with ~/.`);
					const key = pasted.trim();
					if (key !== "") await tryKey(key);
					else if (reference !== "") {
						if (!REFERENCE.test(reference)) throw invalid("args", "That is no 1Password reference.");
						await tryKey(await valueOf(reference));
					}
					const file = (await fileConfig().catch(() => undefined))?.repositories ?? {};
					const named = new Set(folders.map(({ team }) => team));
					const taken = Object.keys(file).filter((team) => !named.has(team)).map((team) => ({ team, folder: "" }));
					const before = kept.value.pasted;
					await asServer(async (server) => {
						const secrets = await server.get(Secrets, {});
						const bytes = new TextEncoder().encode(key);
						const token = key === "" ? undefined : await secrets.put({ thing: board, value: bytes }, server).finally(() => bytes.fill(0));
						await self.tx(async (tx) => {
							const draft = await tx.draft(kept);
							draft.folders = [...folders, ...taken];
							if (token !== undefined) {
								draft.pasted = { thing: board, token };
								draft.reference = "";
							} else if (reference !== "") {
								draft.pasted = null;
								draft.reference = reference;
							}
						}, server);
						if (before !== null && kept.value.pasted?.token !== before.token) await secrets.remove(before, server).catch(() => {});
					}, ctx);
					forgetKey();
					return state();
				},
			};
		},
		{ untraced: true },
	);
	host.serve(
		LinearSetup,
		(_params, _principal, _admitted, self) => {
			const keeper = self.get(Keeper, {});
			return { read: (args, ctx) => keeper.read(args, ctx), save: (args, ctx) => keeper.save(args, ctx) };
		},
		{ admit: admitOwner, untraced: true },
	);
	// Opened from the start: the board reads Linear before anyone opens the form.
	contribute(host, commandPlugin.id("linear-keeper-open"), (self) => void self.get(Keeper, {}).read({}, BACKGROUND_CONTEXT).catch(() => {}));
}
