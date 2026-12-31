// Builds what the plugins draw with: `plugins/primitives/radix.js`, and each plugin's `drawn/` with its layout classes and
// icons. Run it after a new class or icon: `npm run build`. Each plugin's styles reach only its own `[data-ui="<plugin>"]`:
// two sheets over the same elements would override each other's classes by load order.
//
// `npm run build -- <scope> <folder>` instead builds the older kit into a plugin elsewhere that draws with a copy of it:
// `kit/kit.js` (the components it imports, with Radix in them; React stays the page's), `kit/kit.d.ts` and `kit/kit.css`.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const here = new URL("./", import.meta.url);
/** The plugins that draw with `jalco.primitives`, by the `data-ui` their layout classes hold in: `drawn/layout.css` with those
 * classes, and `drawn/icons.js` with the icons they import from it. */
const DRAWN = {
	ask: "ask",
	autocompact: "autocompact",
	checklist: "checklist",
	command: "command",
	connections: "connections",
	controls: "pi-controls",
	guardrails: "guardrails",
	"hide-things": "hide-things",
	home: "home-page",
	messages: "agent-messages",
	office: "office",
	onepassword: "onepassword",
	pierre: "pierre-theme",
	powertoys: "powertoys",
	relay: "claude-relay",
	"roam-git": "jalco-roam-git",
	secrets: "roam-secrets",
	subscriptions: "subscriptions",
	systemmap: "systemmap",
	threads: "jalco-sidebar",
	usage: "usage",
};
const [kitScope, kitFolder] = process.argv.slice(2);
const run = (bin, ...args) => execFileSync(`node_modules/.bin/${bin}`, args, { cwd: here, stdio: ["ignore", "ignore", "inherit"] });

/** Marks what a component's file makes as it loads (its variants, its context) as droppable: a plugin that doesn't use
 * the component gets none of it. */
const unused = {
	name: "unused",
	setup({ onLoad }) {
		onLoad({ filter: /src\/components\/ui\/.*\.tsx$/ }, ({ path }) => ({
			contents: readFileSync(path, "utf8").replace(/= (cva|React\.createContext)\b/g, "= /* @__PURE__ */ $1"),
			loader: "tsx",
		}));
	},
};
/** Pi Roam's own modules stay the page's; a kit that uses none of them doesn't import them. */
const host = {
	name: "host",
	setup({ onResolve }) {
		onResolve({ filter: /^@earendil-works\// }, ({ path }) => ({ path, external: true, sideEffects: false }));
	},
};
/** What a plugin draws may be in a `web` folder of its own. */
const pagesIn = (folder) => (existsSync(new URL("web/", folder)) ? readdirSync(new URL("web/", folder)).map((file) => `web/${file}`) : []);
/** The names a plugin's own files import from `built`: only those are built in. */
function usedBy(folder, built = "kit/kit.js") {
	const names = new Set();
	for (const file of [...readdirSync(folder), ...pagesIn(folder)]) {
		if (!/\.tsx?$/.test(file)) continue;
		for (const [, list] of readFileSync(new URL(file, folder), "utf8").matchAll(new RegExp(`import \\{([^}]*)\\} from "\\.{1,2}/${built.replace(".", "\\.")}"`, "g")))
			for (const each of list.split(",")) if (each.trim() !== "" && !each.trim().startsWith("type ")) names.add(each.trim().split(" as ")[0]);
	}
	return [...names].sort();
}
/** Tailwind's sheet for the classes in `sources`, from the sheet `from`. */
function tailwind(from, sources, out) {
	const input = new URL("src/.build.css", here);
	writeFileSync(input, `@import "./${from}";\n${sources.join("\n")}\n`);
	run("tailwindcss", "-i", "src/.build.css", "-o", out.pathname);
	rmSync(input);
	return readFileSync(out, "utf8");
}
async function buildPrimitives() {
	// The parts of `jalco.primitives`: Radix's, without the kit's look.
	const primitives = new URL("../plugins/primitives/", here);
	const radix = readdirSync(new URL("node_modules/@radix-ui/", here)).map((each) => `@radix-ui/${each}`);
	run("dts-bundle-generator", "--no-check", "--project", "tsconfig.json", "--external-inlines", "radix-ui", "cmdk", ...radix, "-o", new URL("radix.d.ts", primitives).pathname, "src/radix.ts");
	await build({
		absWorkingDir: new URL(here).pathname,
		entryPoints: ["src/radix.ts"],
		outfile: new URL("radix.js", primitives).pathname,
		bundle: true,
		format: "esm",
		target: "es2023",
		jsx: "automatic",
		minify: true,
		legalComments: "eof",
		external: ["react", "react-dom", "react/jsx-runtime"],
		define: { "process.env.NODE_ENV": '"production"' },
		logLevel: "warning",
	});
}
async function buildKit(name, folder) {
	run("dts-bundle-generator", "--no-check", "--project", "tsconfig.json", "--external-inlines", "class-variance-authority", "-o", "node_modules/.kit.d.ts", "src/index.ts");
	const out = new URL("kit/", folder);
	mkdirSync(out, { recursive: true });
	const { metafile } = await build({
		absWorkingDir: new URL(here).pathname,
		stdin: { contents: `export { ${usedBy(folder).join(", ")} } from "./src/index.ts";`, resolveDir: new URL(here).pathname },
		metafile: true,
		plugins: [unused, host],
		outfile: new URL("kit.js", out).pathname,
		bundle: true,
		format: "esm",
		target: "es2023",
		jsx: "automatic",
		minify: true,
		legalComments: "eof",
		external: ["react", "react-dom", "react/jsx-runtime"],
		define: { "process.env.NODE_ENV": '"production"', KIT_SCOPE: JSON.stringify(name) },
		logLevel: "warning",
	});
	writeFileSync(new URL("kit.d.ts", out), readFileSync(new URL("node_modules/.kit.d.ts", here)));
	// Only the components that made it into the bundle: the others' classes would go unused.
	const [{ inputs }] = Object.values(metafile.outputs);
	const sources = Object.entries(inputs)
		.filter(([file, { bytesInOutput }]) => file.startsWith("src/components/") && bytesInOutput > 100)
		.map(([file]) => `@source "./${file.slice(4)}";`)
		.join("\n");
	const css = tailwind("theme.css", [sources, `@source "${folder.pathname}*.tsx";`], new URL("kit.css", out))
		.replace(/:root,\s*:host/g, "[data-ui]")
		.replaceAll("[data-ui]", `[data-ui="${name}"]`)
		.replaceAll("kit-scope", name);
	writeFileSync(new URL("kit.css", out), css);
}
async function buildDrawn() {
	for (const [scope, at] of Object.entries(DRAWN)) {
		const folder = new URL(`../plugins/${at}/`, here);
		const out = new URL("drawn/", folder);
		mkdirSync(out, { recursive: true });
		const icons = usedBy(folder, "drawn/icons.js");
		if (icons.length > 0) {
			await build({
				absWorkingDir: new URL(here).pathname,
				stdin: { contents: `export { ${icons.join(", ")} } from "lucide-react";`, resolveDir: new URL(here).pathname },
				outfile: new URL("icons.js", out).pathname,
				bundle: true,
				format: "esm",
				target: "es2023",
				minify: true,
				legalComments: "eof",
				external: ["react"],
				logLevel: "warning",
			});
			writeFileSync(
				new URL("icons.d.ts", out),
				`import type { ComponentProps, ReactElement } from "react";\n\ntype Icon = (props: ComponentProps<"svg">) => ReactElement;\n${icons.map((each) => `export declare const ${each}: Icon;\n`).join("")}`,
			);
		}
		const own = `[data-ui="${scope}"]`;
		// What another plugin draws in there, or a guest, keeps its own look, up to what this plugin draws in that again.
		const theirs = `${own} :is([data-ui]:not(${own}), [data-guest-of="${scope}"] > :not(${own}))`;
		const reach = `:is(${own}, ${own} *):where(:not(:is(${theirs}, ${theirs} *):not(${theirs} ${own}, ${theirs} ${own} *)))`;
		const css = tailwind("layout.css", [`@source "${folder.pathname}*.tsx";`, `@source "${folder.pathname}web/*.tsx";`], new URL("layout.css", out))
			.replaceAll(":root, :host", own)
			.replaceAll('data-ui="scope"', `data-ui="${scope}"`)
			.replaceAll(".own-reach", reach)
			// The element that opens the scope may carry classes too, which a nested `.class` alone wouldn't reach.
			.replace(/^@media all \{\n([\s\S]*?)\n\}/m, (_all, rules) => `${reach} {\n${rules.replace(/^( +)\./gm, "$1&.")}\n}`);
		writeFileSync(new URL("layout.css", out), css);
	}
}

if (kitFolder === undefined) {
	await buildPrimitives();
	await buildDrawn();
} else await buildKit(kitScope, pathToFileURL(`${resolve(process.env.INIT_CWD ?? ".", kitFolder)}/`));
