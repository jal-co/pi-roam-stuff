// What a card, a request and steps promise a plugin that draws them bare.
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { screen, waitFor } from "@testing-library/dom";
import type { ReactElement } from "react";
import { Card, Request, Steps } from "../primitives.web.ts";

async function drawn(what: ReactElement) {
	const page = await componentPage({ builtIns: ["things"] });
	page.render(what);
	await waitFor(() => assert.ok(document.querySelector("#root [data-primitive]")));
	return page;
}

it("puts a card on the element it is given", async () => {
	await drawn(
		<Card.Root asChild flush variant="quiet">
			<section aria-label="Orders">Forty two</section>
		</Card.Root>,
	);
	const card = screen.getByRole("region", { name: "Orders" });
	assert.deepEqual({ ...card.dataset }, { flush: "", primitive: "card", size: "medium", variant: "quiet" });
});

it("lets a keyboard scroll what a request is about", async () => {
	const page = await drawn(
		<Request.Root>
			<Request.Quote aria-label="Command" code>
				{"echo one\n".repeat(60)}
			</Request.Quote>
		</Request.Root>,
	);
	const quote = screen.getByRole("region", { name: "Command" });
	assert.ok(quote.scrollHeight > quote.clientHeight);
	await page.user.tab();
	assert.ok(document.activeElement === quote);
});

it("scrolls inside a docked request, which keeps the height it is given", async () => {
	await drawn(
		<Request.Root aria-label="Question" docked role="region" style={{ maxBlockSize: 120 }}>
			<div style={{ blockSize: 400 }}>Long</div>
		</Request.Root>,
	);
	const request = screen.getByRole("region", { name: "Question" });
	assert.equal(request.getBoundingClientRect().height, 120);
	const inside = request.querySelector('[data-primitive="request-scroll"]');
	assert.ok(inside !== null && inside.scrollHeight > inside.clientHeight);
});

it("says which step is the current one, and turns its mark only while busy", async () => {
	await drawn(
		<Steps.Root>
			<Steps.Step state="done">One</Steps.Step>
			<Steps.Step busy state="current">
				Two
			</Steps.Step>
			<Steps.Step busy state="waiting">
				Three
			</Steps.Step>
		</Steps.Root>,
	);
	const steps = screen.getAllByRole("listitem");
	assert.deepEqual(
		steps.map((step) => step.getAttribute("aria-current")),
		[null, "step", null],
	);
	assert.deepEqual(
		steps.map((step) => step.querySelector('[data-primitive="spinner"]') !== null),
		[false, true, false],
	);
});
