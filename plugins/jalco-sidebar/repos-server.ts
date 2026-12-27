// The repositories sessions work in: what each session's agents did where, added up a repository. A folder is told to
// be one by git on the session's machine, so a worktree and its main checkout are one, and so are two clones.
import {
	arr,
	type Context,
	eq,
	type FacetHost,
	int,
	method,
	nullable,
	obj,
	type PiRoamPrincipal,
	queries,
	query,
	SessionId,
	type Static,
	str,
} from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { admitOwner, type ExecutionEnv, Things } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections, reachMachine } from "@earendil-works/pi-roam/v1/server/environments";
import { Checkout, Project, Projects, Repo, SessionRepos, SETTLED } from "./contract.ts";
import { LOOK } from "./look-script.ts";
import { threadsPlugin } from "./stored.ts";
import { admitPresent } from "./pulls-server.ts";
import { type Found, lookOf, repoOf } from "./visits.ts";

/** Every session's repositories. It checks no caller: `SessionRepos` does. */
export const RepoStore = threadsPlugin.local("repo-store", {
	version: 2,
	params: {},
	members: {
		repos: queries(Repo, { ofSession: obj({ session: SessionId }) }),
		home: queries(Repo, { ofSession: obj({ session: SessionId }) }),
		/** Adds what was seen; the first repository to reach `SETTLED` becomes the session's home, for good. */
		add: method(obj({ session: SessionId, machine: MachineId, repos: arr(obj({ repo: Repo, top: str() })) })),
		/** Where in its home repository a session last worked. */
		place: method(obj({ session: SessionId }), nullable(Checkout)),
		/** Where in repository `key` it last worked. */
		placeIn: method(obj({ session: SessionId, key: str() }), nullable(Checkout)),
		/** The repository its row is under: its home, else the likeliest. */
		top: method(obj({ session: SessionId }), nullable(obj({ key: str(), name: str() }))),
		forget: method(obj({ session: SessionId })),
	},
});

const Repos = threadsPlugin.table("repos", {
	version: 1,
	columns: { session: SessionId, key: str(), name: str(), score: int() },
	key: ["session", "key"],
	indexes: { by_score: ["session", "score"] },
});

const Homes = threadsPlugin.table("homes", {
	version: 1,
	columns: { session: SessionId, key: str(), name: str(), machine: str<MachineId>(), folder: str() },
	key: ["session"],
});

/** The added repositories. It checks no caller: `Projects` does. */
const ProjectStore = threadsPlugin.local("project-store", {
	version: 1,
	params: {},
	members: {
		projects: queries(Project, { all: obj({}) }),
		get: method(obj({ key: str() }), nullable(Project)),
		put: method(Project),
		remove: method(obj({ key: str() })),
	},
});

const Added = threadsPlugin.table("projects", {
	version: 1,
	columns: { key: str(), name: str(), machine: str<MachineId>(), folder: str() },
	key: ["key"],
});

/** Where a session last worked in each repository, settled there or not. */
const Places = threadsPlugin.table("places", {
	version: 1,
	columns: { session: SessionId, key: str(), machine: str<MachineId>(), folder: str() },
	key: ["session", "key"],
});

/**
 * The folder's shared git folder, its checkout, then its origin. The folder comes as an argument, never in the script's text; one
 * that is gone (a removed worktree) is told by the nearest folder above it.
 */
const WHERE = `d=$1
case "$d" in "~/"*) d="$HOME/\${d#??}";; esac
while [ ! -d "$d" ] && [ "$d" != / ] && [ "$d" != . ]; do d=$(dirname -- "$d"); done
c=$(git -C "$d" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || exit 0
printf '%s\\n' "$c"
git -C "$d" rev-parse --show-toplevel 2>/dev/null || echo
git -C "$d" remote get-url origin 2>/dev/null || true`;

/** The main checkout of the one at `$1`; the one itself where a bare repository has no main one. */
const MAIN = `cd -- "$1" 2>/dev/null || exit 0
c=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || exit 0
if [ "$(git rev-parse --path-format=absolute --git-dir)" = "$c" ] || [ "$(git --git-dir="$c" config --bool core.bare)" = true ]
then git rev-parse --show-toplevel
else git worktree list --porcelain | sed -n '1s/^worktree //p'
fi`;

/** What `script` prints about `folder` on `env`'s machine; nothing where it fails. */
async function ask(env: ExecutionEnv, script: string, folder: string, context: Context): Promise<string> {
	let out = "";
	const ran = await env.exec(
		["sh", "-c", script, "sh", folder],
		{
			timeout: 8000,
			onOutput: (text, _context, info) => {
				if (info.stream !== "stderr") out += text;
			},
		},
		context,
	);
	return ran.ok && ran.value.exitCode === 0 ? out : "";
}

/** The repository `folder` is in, with its main checkout; asked anew, as a worktree may be gone since. */
async function mainOf(env: ExecutionEnv, folder: string, machine: MachineId, ctx: Context): Promise<Project | undefined> {
	const found = repoOf(await ask(env, WHERE, folder, ctx), machine);
	if (found === undefined) return undefined;
	const main = (await ask(env, MAIN, found.top, ctx)).trim();
	return main === "" ? undefined : { key: found.key, name: found.name, machine, folder: main };
}

export function serveRepos(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(RepoStore, (_params, self) => {
		const repos = self.table(Repos);
		const homes = self.table(Homes);
		const places = self.table(Places);
		const ofSession = ({ session }: { session: SessionId }) =>
			query(Repos)
				.where((c) => eq(c.session, session))
				.orderBy((c) => c.score, "desc");
		return {
			repos: self.queries(repos, { map: ({ session: _session, ...row }) => row }, { ofSession }),
			home: self.queries(
				homes,
				{ map: ({ key, name }) => ({ key, name, score: SETTLED }) },
				{ ofSession: ({ session }) => query(Homes).where((c) => eq(c.session, session)) },
			),
			add: ({ session, machine, repos: more }, ctx) =>
				self.tx(async (tx) => {
					let home = (await tx.get(homes, { session }))?.key;
					const scored = [];
					for (const { repo, top } of more) {
						const { key, name } = repo;
						const score = ((await tx.get(repos, { session, key }))?.score ?? 0) + repo.score;
						tx.put(repos, { session, key, name, score });
						tx.put(places, { session, key, machine, folder: top });
						scored.push({ key, name, score, top });
					}
					const settled = scored.sort((a, b) => b.score - a.score).find(({ score }) => score >= SETTLED);
					if (home === undefined && settled !== undefined) home = settled.key;
					// The checkout it is in now: a session may move on to a worktree of its repository.
					const there = scored.find(({ key }) => key === home);
					if (there !== undefined)
						tx.put(homes, { session, key: there.key, name: there.name, machine, folder: there.top });
					return null;
				}, ctx),
			place: async ({ session }, ctx) =>
				self.tx(async (tx) => {
					const home = await tx.get(homes, { session });
					return home === undefined ? null : { machine: home.machine, folder: home.folder };
				}, ctx),
			placeIn: async ({ session, key }, ctx) =>
				self.tx(async (tx) => {
					const place = await tx.get(places, { session, key });
					if (place !== undefined) return { machine: place.machine, folder: place.folder };
					// A session from before places were kept.
					const home = await tx.get(homes, { session });
					return home?.key === key ? { machine: home.machine, folder: home.folder } : null;
				}, ctx),
			top: async ({ session }, ctx) =>
				self.tx(async (tx) => {
					const home = await tx.get(homes, { session });
					if (home !== undefined) return { key: home.key, name: home.name };
					const [likeliest] = (await tx.page(repos, ofSession({ session }), 1)).items;
					return likeliest === undefined ? null : { key: likeliest.key, name: likeliest.name };
				}, ctx),
			forget: ({ session }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(repos, (c) => eq(c.session, session));
					tx.deleteWhere(homes, (c) => eq(c.session, session));
					tx.deleteWhere(places, (c) => eq(c.session, session));
					return null;
				}, ctx),
		};
	});
	host.serve(
		SessionRepos,
		({ session }, _principal, _admitted, self) => {
			const store = self.get(RepoStore, {});
			const things = self.get(Things, {});
			const keep = self.registry(MachineConnections);
			/** What git said already, by machine and folder; a folder that is no repository is asked again. */
			const known = new Map<string, Found>();
			const find = async (env: ExecutionEnv, folder: string, machine: MachineId, ctx: Context) => {
				const at = `${machine} ${folder}`;
				const before = known.get(at);
				if (before !== undefined) return before;
				const found = repoOf(await ask(env, WHERE, folder, ctx), machine);
				if (found !== undefined) known.set(at, found);
				return found;
			};
			return {
				repos: self.list("repos", [[store.repos.ofSession, { session }]]).value,
				home: self.list("home", [[store.home.ofSession, { session }]]).value,
				visited: async ({ visits, machine }, ctx) => {
					const on = await reachMachine(things, keep.value, session, machine, ctx);
					if (on === undefined) return null;
					const seen = new Map<string, { repo: Static<typeof Repo>; top: string }>();
					for (const { folder, weight } of visits) {
						const found = await find(on.env, folder, machine, ctx);
						if (found === undefined) continue;
						const { key, name, top } = found;
						seen.set(key, { repo: { key, name, score: (seen.get(key)?.repo.score ?? 0) + weight }, top });
					}
					if (seen.size > 0) await store.add({ session, machine, repos: [...seen.values()] }, ctx);
					return null;
				},
				look: async (_args, ctx) => {
					const place = await store.place({ session }, ctx);
					if (place === null) return null;
					const on = await reachMachine(things, keep.value, session, place.machine, ctx);
					return on === undefined ? null : (lookOf(await ask(on.env, LOOK, place.folder, ctx)) ?? null);
				},
				checkout: async ({ key }, ctx) => {
					const place = await store.placeIn({ session, key }, ctx);
					if (place === null) return null;
					const { machine } = place;
					const on = await reachMachine(things, keep.value, session, machine, ctx);
					if (on === undefined) return null;
					const main = await mainOf(on.env, place.folder, machine, ctx);
					// Another repository may be above a folder that is gone.
					return main?.key === key ? { machine, folder: main.folder } : null;
				},
			};
		},
		{ admit: admitPresent },
	);
	host.serve(ProjectStore, (_params, self) => {
		const added = self.table(Added);
		return {
			projects: self.queries(added, { map: (row) => row }, { all: (_args: object) => query(Added).orderBy((c) => c.name, "asc") }),
			get: ({ key }, ctx) => self.tx(async (tx) => (await tx.get(added, { key })) ?? null, ctx),
			put: (project, ctx) =>
				self.tx(async (tx) => {
					tx.put(added, project);
					return null;
				}, ctx),
			remove: ({ key }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(added, (c) => eq(c.key, key));
					return null;
				}, ctx),
		};
	});
	host.serve(
		Projects,
		({ workspace }, _principal, _admitted, self) => {
			const store = self.get(ProjectStore, {});
			const things = self.get(Things, {});
			const keep = self.registry(MachineConnections);
			const find = async ({ machine, folder }: Checkout, ctx: Context) => {
				const on = await reachMachine(things, keep.value, workspace, machine, ctx);
				return on === undefined ? undefined : mainOf(on.env, folder, machine, ctx);
			};
			return {
				projects: self.list("projects", [[store.projects.all, {}]]).value,
				add: async (at, ctx) => {
					const project = await find(at, ctx);
					if (project === undefined) return null;
					await store.put(project, ctx);
					return project.key;
				},
				remove: ({ key }, ctx) => store.remove({ key }, ctx),
				checkout: async ({ key }, ctx) => {
					const at = await store.get({ key }, ctx);
					const now = at === null ? undefined : await find(at, ctx);
					return now?.key === key ? { machine: now.machine, folder: now.folder } : null;
				},
			};
		},
		{ admit: admitOwner },
	);
}
