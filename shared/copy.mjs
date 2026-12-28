// Copies what several plugins share, and isn't drawn with the kit, into each: a plugin is installed as one folder and can't
// import from beside it. Change a file here, never its copies, and run `node shared/copy.mjs`; `--check` only compares.
import { copyFileSync, readFileSync } from "node:fs";

const COPIES = {
	"pane-close.ts": ["office", "powertoys"],
	"rail-slot.ts": ["powertoys", "subscriptions"],
	"rail-slot.css": ["powertoys", "subscriptions"],
	"claude-mark.tsx": ["claude-relay"],
	"shown-elsewhere.ts": ["command", "jalco-sidebar"],
	"dom.d.ts": ["powertoys", "subscriptions", "systemmap", "usage"],
	"preferences-link.ts": ["powertoys", "subscriptions"],
	"redact.ts": ["onepassword", "roam-secrets"],
	"read-secret.ts": ["command", "onepassword"],
	"pick-secret.ts": ["command", "onepassword"],
	"primitives.web.ts": ["primitives", "systemmap"],
	"cn.ts": [],
	"use-now.ts": [],
	"test/tabs.tsx": ["office", "powertoys"],
	"test/stage.ts": ["powertoys", "systemmap"],
	"test/close-request.tsx": ["powertoys"],
	"test/stand-ins.ts": ["jalco-roam-git", "office", "powertoys", "roam-secrets", "subscriptions"],
};

const check = process.argv.includes("--check");
let stale = 0;
for (const [file, plugins] of Object.entries(COPIES)) {
	const from = new URL(file, import.meta.url);
	for (const plugin of plugins) {
		const to = new URL(`../plugins/${plugin}/${file}`, import.meta.url);
		if (!check) copyFileSync(from, to);
		else if (!readFileSync(from).equals(readFileSync(to))) {
			stale += 1;
			console.error(`plugins/${plugin}/${file} differs from shared/${file}`);
		}
	}
}
process.exitCode = stale > 0 ? 1 : 0;
