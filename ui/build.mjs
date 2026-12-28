// Builds the kit into each plugin that uses it: `kit/kit.js` (the components it imports, with Radix in them; React stays the
// page's), `kit/kit.d.ts`, and `kit/kit.css`, holding the utilities that plugin's files use. Run it after changing a
// component or a plugin's classes: `npm run build`. Each plugin's styles reach only its own `[data-ui="<plugin>"]`: two
// sheets over the same elements would override each other's classes by load order.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const here = new URL("./", import.meta.url);
/** Each plugin by its scope's name: its folder under `plugins/`. */
const PLUGINS = { kit: "kit" };
/** The plugins that draw with the running `jalco.kit` instead of a copy: their `kit.js` only names its components, and its
 * sheet holds their classes. */
const SHARING = [];
/** The plugins that draw with `jalco.primitives`, by the `data-ui` their layout classes hold in: `drawn/layout.css` with those
 * classes, and `drawn/icons.js` with the icons they import from it. */
const DRAWN = {
	ask: "ask",
	autocompact: "autocompact",
	checklist: "checklist",
	command: "command",
	controls: "pi-controls",
	guardrails: "guardrails",
	home: "home-page",
	mcp: "mcp-servers",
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
/** `npm run build -- <scope> <folder>`: only the plugin in that folder, which may be outside this repository. */
const [only, elsewhere] = process.argv.slice(2);
const targets = elsewhere === undefined ? Object.entries(PLUGINS).map(([name, at]) => [name, new URL(`../plugins/${at}/`, here)]) : [[only, pathToFileURL(`${resolve(process.env.INIT_CWD ?? ".", elsewhere)}/`)]];
const run = (bin, ...args) => execFileSync(`node_modules/.bin/${bin}`, args, { cwd: here, stdio: ["ignore", "ignore", "inherit"] });

run("dts-bundle-generator", "--no-check", "--project", "tsconfig.json", "--external-inlines", "class-variance-authority", "-o", "node_modules/.kit.d.ts", "src/index.ts");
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
/** The names a plugin's own files import from `built`: only those are built in. */
function usedBy(folder, built = "kit/kit.js") {
	const names = new Set();
	for (const file of readdirSync(folder)) {
		if (!/\.tsx?$/.test(file)) continue;
		for (const [, list] of readFileSync(new URL(file, folder), "utf8").matchAll(new RegExp(`import \\{([^}]*)\\} from "\\./${built.replace(".", "\\.")}"`, "g")))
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
const kebab = (name) => name.replace(/(?!^)([A-Z])/g, "-$1").toLowerCase();
/** What `kit.js` is built from. */
function contentsOf(name, folder) {
	if (name === "kit") return readFileSync(new URL("src/index.ts", here), "utf8").replace('export * from "./icons.ts"', "").replaceAll('"./', '"./src/');
	const used = usedBy(folder);
	if (!SHARING.includes(name)) return `export { ${used.join(", ")} } from "./src/index.ts";`;
	// An icon is smaller than a component that looks it up.
	const components = used.filter((each) => /^[A-Z]/.test(each) && !each.endsWith("Icon"));
	const rest = used.filter((each) => !components.includes(each));
	return [
		'import { plugin } from "@earendil-works/pi-roam/v1/web";',
		'const kit = plugin("jalco.kit");',
		...components.map((each) => `export const ${each} = kit.component("${kebab(each)}");`),
		`export { ${rest.join(", ")} } from "./src/index.ts";`,
	].join("\n");
}
if (elsewhere === undefined) {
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
for (const [name, folder] of targets) {
	const out = new URL("kit/", folder);
	mkdirSync(out, { recursive: true });
	const { metafile } = await build({
		absWorkingDir: new URL(here).pathname,
		stdin: { contents: contentsOf(name, folder), resolveDir: new URL(here).pathname },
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
		define: { "process.env.NODE_ENV": '"production"', KIT_SCOPE: JSON.stringify(SHARING.includes(name) ? "kit" : name) },
		logLevel: "warning",
	});
	writeFileSync(new URL("kit.d.ts", out), readFileSync(new URL("node_modules/.kit.d.ts", here)));
	if (SHARING.includes(name)) {
		rmSync(new URL("kit.css", out), { force: true });
		continue;
	}
	// Only the components that made it into the bundle: the others' classes would go unused.
	const [{ inputs }] = Object.values(metafile.outputs);
	const sources = Object.entries(inputs)
		.filter(([file, { bytesInOutput }]) => file.startsWith("src/components/") && bytesInOutput > 100)
		.map(([file]) => `@source "./${file.slice(4)}";`)
		.join("\n");
	const scanned = name === "kit" ? SHARING.map((each) => new URL(`../plugins/${PLUGINS[each]}/`, here)) : [folder];
	const css = tailwind("theme.css", [sources, ...scanned.map((each) => `@source "${each.pathname}*.tsx";`)], new URL("kit.css", out))
		.replace(/:root,\s*:host/g, "[data-ui]")
		.replaceAll("[data-ui]", `[data-ui="${name}"]`)
		.replaceAll("kit-scope", name);
	writeFileSync(new URL("kit.css", out), css);
}
if (elsewhere === undefined)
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
		const css = tailwind("layout.css", [`@source "${folder.pathname}*.tsx";`], new URL("layout.css", out))
			.replaceAll(":root, :host", own)
			.replaceAll('data-ui="scope"', `data-ui="${scope}"`)
			.replaceAll(".own-reach", reach)
			// The element that opens the scope may carry classes too, which a nested `.class` alone wouldn't reach.
			.replace(/^@media all \{\n([\s\S]*?)\n\}/m, (_all, rules) => `${reach} {\n${rules.replace(/^( +)\./gm, "$1&.")}\n}`);
		writeFileSync(new URL("layout.css", out), css);
	}
