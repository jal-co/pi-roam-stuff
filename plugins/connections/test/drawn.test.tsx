// roam-test: plugins ../primitives
// Long texts in a question: folded with a button, except code.
import assert from "node:assert/strict";
import { it } from "node:test";
import { Drawn } from "../web/drawn.tsx";
import { drawnPage } from "./page.ts";

const LONG = `${Array.from({ length: 60 }, (_, line) => `const line${line} = ${line};`).join("\n")}\nawait removeAll();`;

it("shows all of the code, however long it is", async () => {
	const { render, screen } = await drawnPage({ as: "editor" });
	render(<Drawn as="code" text={LONG} />);
	await screen.findByText(/await removeAll\(\);/);
	assert.equal(screen.queryByRole("button"), null);
});

it("still folds another long text", async () => {
	const { render, screen } = await drawnPage({ as: "editor" });
	render(<Drawn as="text" text={LONG} />);
	assert.equal((await screen.findByRole("button")).getAttribute("aria-expanded"), "false");
});
