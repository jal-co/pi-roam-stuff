// Checks plugins as AGENTS.md asks: the shared copies, types and tests. `node check.mjs [plugin...]`; without names, each
// plugin changed since origin/main. What passed is noted in Git's folder, which `hooks/pre-push` reads.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const [major, minor] = process.versions.node.split(".").map(Number);
/** On an older one the tests' workers hang. */
const NODE = major > 26 || (major === 26 && minor >= 15) ? [process.execPath] : ["mise", "x", "node@26.15.1", "--", "node"];
const LIMITED = existsSync(join(homedir(), ".local/bin/roam-check")) ? ["roam-check", "--limit", "30m"] : [];
const git = (args, env = {}) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", env: { ...process.env, ...env } }).trim();

const changed = () =>
	[git(["diff", "--name-only", git(["merge-base", "HEAD", "origin/main"])]), git(["ls-files", "--others", "--exclude-standard"])]
		.flatMap((files) => files.split("\n"))
		.flatMap((file) => file.match(/^plugins\/([^/]+)\//)?.[1] ?? [])
		.filter((name) => existsSync(join(ROOT, "plugins", name)));
const names = process.argv.length > 2 ? process.argv.slice(2) : [...new Set(changed())];
for (const name of names) if (!existsSync(join(ROOT, "plugins", name, "plugin.json"))) throw new Error(`plugins/${name} is no plugin`);

/** The running Pi's version of Pi Roam with what the tests need beside it, installed once. */
function packages() {
	const running = join(homedir(), ".local/share/pi-roam-host/current/node_modules/@earendil-works/pi-roam/package.json");
	const { version } = JSON.parse(readFileSync(running, "utf8"));
	const folder = join(homedir(), ".cache/pi-roam-stuff", version);
	if (!existsSync(join(folder, "done"))) {
		console.log(`Installing Pi Roam ${version} for the tests`);
		mkdirSync(folder, { recursive: true });
		const { dependencies: office } = JSON.parse(readFileSync(join(ROOT, "plugins/office/package.json"), "utf8"));
		const dependencies = { ...office, "@earendil-works/pi-roam": version, "@testing-library/dom": "^10.4.2", "@types/node": "^22.19.19", "@types/react": "^19.3.4", "@types/react-dom": "^19.3.0", typescript: "5.9" };
		writeFileSync(join(folder, "package.json"), JSON.stringify({ private: true, dependencies }));
		execFileSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: folder, stdio: "inherit" });
		writeFileSync(join(folder, "done"), "");
	}
	return join(folder, "node_modules");
}

const links = [];
function link(target, path) {
	if (existsSync(path)) return;
	if (lstatSync(path, { throwIfNoEntry: false })) throw new Error(`${path} points at nothing`);
	symlinkSync(target, path);
	links.push(path);
}
process.on("exit", () => links.forEach((path) => unlinkSync(path)));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));

/** Git's name for what is in each plugin's folder now, committed or not. */
function contents() {
	const folder = mkdtempSync(join(tmpdir(), "check-"));
	const env = { GIT_INDEX_FILE: join(folder, "index") };
	try {
		git(["read-tree", "HEAD"], env);
		git(["add", "-A", "--", "plugins"], env);
		const tree = git(["write-tree"], env);
		return new Map(names.map((name) => [name, git(["rev-parse", `${tree}:plugins/${name}`])]));
	} finally {
		rmSync(folder, { recursive: true });
	}
}

function run(command, cwd) {
	const env = { ...process.env, COMMAND_LINEAR_CONFIG: "/nonexistent", PI_ROAM_BROWSER_TESTS: "1", NO_COLOR: "1" };
	const { status, stdout, stderr } = spawnSync(command[0], command.slice(1), { cwd, env, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
	return { ok: status === 0, said: `${stdout}${stderr}` };
}

let failed = false;
const report = (what, { ok, said }) => {
	failed ||= !ok;
	console.log(`${ok ? "passed" : "FAILED"}  ${what}`);
	if (!ok) console.log(said.trim());
	return ok;
};

report("shared copies", run([process.execPath, "shared/copy.mjs", "--check"], ROOT));
if (names.length > 0) {
	const installed = packages();
	link(installed, join(ROOT, "node_modules"));
	link(process.env.PRIMITIVES ?? join(homedir(), "dev/pi-roam-primitives"), join(ROOT, "plugins/primitives"));
	const before = contents();
	for (const name of names) {
		const folder = join(ROOT, "plugins", name);
		const typed = report(`${name}: types`, run([...LIMITED, process.execPath, join(installed, "typescript/bin/tsc"), "-p", ".", "--noEmit"], folder));
		const tests = existsSync(join(folder, "test")) ? readdirSync(join(folder, "test")).filter((file) => /\.test\.tsx?$/.test(file)) : [];
		const test = tests.length === 0 ? { ok: true, said: "" } : run([...LIMITED, ...NODE, "--import", "@earendil-works/pi-roam/v1/testing/register", "--test-timeout=120000", "--test-reporter=spec", "--test", ...tests.map((file) => `test/${file}`)], folder);
		const tested = report(`${name}: ${tests.length} test files`, { ok: test.ok, said: test.said.slice(test.said.indexOf("failing tests:")) });
		for (const skipped of test.said.match(/^\s*﹣ .*$/gm) ?? []) console.log(`  not run: ${skipped.trim().slice(2)}`);
		if (typed && tested) appendFileSync(join(git(["rev-parse", "--path-format=absolute", "--git-common-dir"]), "checked"), `${before.get(name)} ${name}\n`);
	}
}
process.exitCode = failed ? 1 : 0;
