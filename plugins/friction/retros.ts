// Autoretro's own retros of a person, as its `contract.ts` (MIT, Patrick Kerschbaum) declares them: another
// plugin reaches them by name and by this very shape. Once Autoretro changes it, nothing looks back until it is changed here.
import { arr, bool, EpochMs, int, listOf, method, obj, oneOf, opt, plugin, Server, SessionId, str, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ModelChoice } from "@earendil-works/pi-roam/v1/harness";

const IN_PROJECT = { project: WorkspaceId, projectName: str() };
const Report = obj({
	report: str(),
	session: SessionId,
	sessionName: str(),
	...IN_PROJECT,
	folder: str(),
	state: oneOf("running", "failed", "ready", "digested"),
	candidates: int({ min: 0 }),
	startedAt: EpochMs,
	endedAt: EpochMs,
});
const FindingStatus = oneOf("open", "watching", "dismissed");
const Finding = obj({
	finding: str(),
	title: str({ min: 1, max: 200 }),
	area: oneOf("navigation", "automated checks", "coding standards", "global AGENTS.md", "tool economy", "no-ops", "information access", "other"),
	severity: oneOf("high", "medium", "low"),
	where: str({ min: 1, max: 300 }),
	proposal: str({ min: 1, max: 8_000 }),
	...IN_PROJECT,
	everywhere: bool(),
	status: FindingStatus,
	cameBack: bool(),
	reports: arr(str()),
	updatedAt: EpochMs,
});

export const Retros = plugin("patricktree.autoretro").remote("retros", {
	version: 4,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: {
		waiting: int({ min: 0 }),
		digesting: arr(obj({ project: WorkspaceId, session: SessionId })),
		unplaced: bool(),
		reports: listOf(Report),
		findings: listOf(Finding),
	},
	methods: {
		start: method(obj({ session: SessionId, archive: bool() })),
		digest: method(obj({ project: WorkspaceId, model: opt(ModelChoice) }), obj({ session: SessionId })),
		discardDigest: method(obj({ project: WorkspaceId })),
		place: method(),
		read: method(obj({ report: str() }), obj({ text: str() })),
		remove: method(obj({ report: str() })),
		decide: method(obj({ finding: str(), status: FindingStatus })),
	},
});
