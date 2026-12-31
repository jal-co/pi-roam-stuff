// roam-test: plugins ../primitives
// The card of a change in a Google app: what it is about stands above everything that goes out.
import assert from "node:assert/strict";
import { it } from "node:test";
import { waitFor } from "@testing-library/dom";
import { ownCard } from "../own-cards.ts";
import type { ConsentAnswer } from "../requests.ts";
import type { BuiltInId } from "../services.ts";
import { ConsentDescription, ConsentForm } from "../web/consent-form.tsx";
import { drawnPage } from "./page.ts";

type Props = Parameters<typeof ConsentForm>[0];

async function show(service: BuiltInId, tool: string, given: Record<string, unknown>, fact: string, ...more: string[]) {
	const page = await drawnPage({ as: "editor" });
	const answers: ConsentAnswer[] = [];
	const card = { ...ownCard(service, tool)!, facts: [fact, ...more].map((en) => ({ en })) };
	const input = { service, tool, account: "me@example.com", arguments: given, line: "l1", card };
	const props = {
		input,
		canAnswer: true,
		pending: false,
		failed: false,
		answer: async (value: ConsentAnswer) => void answers.push(value),
		decline: async () => {},
		status: "open",
	} as unknown as Props;
	page.render(
		<section>
			<h2>
				<ConsentDescription input={props.input} />
			</h2>
			<ConsentForm {...props} />
		</section>,
	);
	await page.screen.findByText(fact);
	return { answers, card, page };
}

it("shows the event's name, the fields in words, and gives the yes with the card", async () => {
	const { answers, card, page } = await show(
		"calendar",
		"update_event",
		{ eventId: "e1", summary: "Kickoff Brook & Sons", startTime: "2027-01-12T10:00:00" },
		"Event: Kickoff",
		"Google may email the guests about this.",
	);
	const [first, second] = [...document.querySelectorAll("[data-facts] li")].map((one) => one.getBoundingClientRect());
	assert.ok(second!.top >= first!.bottom, "each on a line of its own");
	page.screen.getByRole("heading", { name: "Google Calendar: Change an event" });
	page.screen.getByText("Kickoff Brook & Sons");
	const facts = document.querySelector("[data-facts]")!;
	const fields = document.querySelector("dl")!;
	assert.ok(facts.compareDocumentPosition(fields) & Node.DOCUMENT_POSITION_FOLLOWING);
	await page.user.click(page.screen.getByRole("button", { name: "Allow once" }));
	await waitFor(() => assert.equal(answers.length, 1));
	assert.deepEqual((answers[0] as { yes: { card: unknown } }).yes.card, card);
});

it("draws cells as a table, formulas as they are, and says what is cleared", async () => {
	const values = [
		["Design", 12, "=B2*95"],
		["Build", 40, null],
		["", true, "x"],
	];
	const { page } = await show(
		"sheets",
		"append_values",
		{ spreadsheetId: "s1", range: "'2026'!A1", values },
		"Spreadsheet: Budget",
	);
	const cells = [...page.screen.getByRole("table").querySelectorAll("td")].map(({ textContent }) => textContent);
	assert.deepEqual(cells, ["Design", "12", "=B2*95", "Build", "40", "unchanged", "empty", "true", "x"]);
});

it("names each of several changes in a document by what it does", async () => {
	const requests = [
		{ replaceAllText: { containsText: { text: "old street 1" }, replaceText: "New street 2" } },
		{ deleteContentRange: { range: { startIndex: 5, endIndex: 90 } } },
	];
	const { page } = await show("docs", "update_doc", { documentId: "d1", requests }, "Document: Contract");
	page.screen.getByRole("button", { name: /replace all text/i });
	page.screen.getByRole("button", { name: /delete content range/i });
});
