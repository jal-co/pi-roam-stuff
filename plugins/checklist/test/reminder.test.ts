// The rule that makes the checklist used: a request that runs on past a few rounds of tool calls without a list is asked
// for one, once, in a result. Short work, questions answered by calls made together, scripts, subagents and work that
// has a list are never touched.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, uuidv7 } from "@earendil-works/pi-roam/v1";
import {
	builtInPlugin,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";

const PRIMITIVES = fileURLToPath(new URL("../../primitives/", import.meta.url));
const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let h: TestHarness;
beforeEach(async () => {
	t = await testServer({ plugins: [PRIMITIVES, ROOT, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [ROOT, builtInPlugin("subagents")], settings: "agent thing" }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
	}
});

type Call = ReturnType<typeof fauxToolCall>;
const script = (code: string) => fauxToolCall("codemode", { code });
const work = () => script('return "worked";');
const STEPS = [{ text: "Do it", status: "active" }];
const list = () => fauxToolCall("jalco__checklist__plan__update", { steps: STEPS });

const answers = (rounds: readonly (Call | readonly Call[])[]) => [
	...rounds.map((calls) => fauxAssistantMessage([calls].flat() as Call[], { stopReason: "toolUse" })),
	fauxAssistantMessage([fauxText("Done.")]),
];
const asked = () => h.results().map(({ text }) => text.includes("work of several steps"));

/** Runs one request making `rounds` one after another; for each call of the conversation, whether its result asked for a list. */
async function run(...rounds: (Call | readonly Call[])[]) {
	h.respond(answers(rounds));
	assert.equal((await h.ask("Do the work.", context)).status, "done");
	return asked();
}

it("leaves short work alone", async () => {
	assert.deepEqual(await run(work(), work(), work()), [false, false, false]);
});

it("runs the fourth round and asks once in its result", async () => {
	assert.deepEqual(await run(work(), work(), work(), work(), work(), work()), [
		false,
		false,
		false,
		true,
		false,
		false,
	]);
	assert.ok(h.results().every(({ text }) => text.includes("\nworked")), h.results()[3]!.text);
});

it("counts calls made together as one, and asks with only the first of them", async () => {
	assert.deepEqual(await run([work(), work(), work(), work(), work()]), Array(5).fill(false));
	const later = await run(work(), work(), work(), [work(), work(), work()]);
	assert.deepEqual(later.slice(5), [false, false, false, true, false, false]);
});

it("takes the list with the next call", async () => {
	const all = await run(work(), work(), work(), work(), [list(), work()], work(), work());
	assert.deepEqual(all, [false, false, false, true, false, false, false, false]);
	assert.match(h.results()[4]!.text, /"total":1/);
});

it("asks nothing of work with a list, and asks again for a new request", async () => {
	assert.deepEqual(await run([list(), work()], work(), work(), work(), work()), Array(6).fill(false));
	assert.deepEqual((await run(work(), work(), work(), work())).slice(6), [false, false, false, true]);
});

it("asks nothing in a call a script makes, and takes a list a script sets", async () => {
	const many = "for (let n = 0; n < 6; n++) await tools.jalco__checklist__plan__list({}); return 'read';";
	const last = `${many.replace("return 'read';", "")} return JSON.stringify("work of".length);`;
	const all = await run(work(), work(), script(many), script(last));
	assert.deepEqual(all, [false, false, false, true], "the script itself is the fourth call");
	const listed = await run(
		script(`await tools.jalco.checklist.plan.update({ steps: ${JSON.stringify(STEPS)} }); return 1;`),
		work(),
		work(),
		work(),
		script(many),
	);
	assert.deepEqual(listed.slice(4), Array(5).fill(false));
	assert.equal(h.results().at(-1)!.text.includes("read"), true);
});

it("doesn't ask again for a message that comes while the agent works", async () => {
	const steer = async () => {
		await (await h.harness(context)).submit(
			undefined,
			{
				text: "Also this.",
				requestId: uuidv7(),
				whenBusy: "steer",
				author: { kind: "plugin", plugin: "acme.news" as never, name: "News" },
			},
			context,
		);
	};
	const [first, ...rest] = answers([[list(), work()], work(), work(), work(), work(), work()]);
	h.respond([
		first!,
		async () => {
			await steer();
			return rest[0] as never;
		},
		...rest.slice(1),
	]);
	assert.equal((await h.ask("Do the work.", context)).status, "done");
	assert.deepEqual(asked(), Array(7).fill(false));
});

it("never touches a subagent, which has no list to set, also once a person writes to it", async () => {
	type Request = { messages: { role: string; toolsAdded?: { name: string }[]; toolsRemoved?: { name: string }[] }[] };
	const seen: { tools: Set<string>; text: string }[] = [];
	const look =
		(step: ReturnType<typeof fauxAssistantMessage>) =>
		({ messages }: Request) => {
			const tools = new Set<string>();
			for (const { toolsAdded = [], toolsRemoved = [] } of messages) {
				for (const { name } of toolsAdded) tools.add(name);
				for (const { name } of toolsRemoved) tools.delete(name);
			}
			seen.push({ tools, text: JSON.stringify(messages) });
			return step;
		};
	const long = () => answers([work(), work(), work(), work(), work()]).map((step) => look(step) as never);
	h.respond([
		fauxAssistantMessage(
			[
				script(
					'return await tools.pi__subagents__tools__spawn({ name: "helper", task: "Look around.", wait: true });',
				),
			],
			{ stopReason: "toolUse" },
		),
		...long(),
		look(fauxAssistantMessage([fauxText("All done.")])) as never,
	]);
	assert.equal((await h.ask("Use a helper.", context)).status, "done");
	assert.equal(seen.length, 7, h.results()[0]?.text);
	const main = seen.pop()!;
	assert.ok(main.tools.has("jalco__checklist__plan__update"));
	assert.ok(seen.every(({ tools }) => tools.has("codemode") && !tools.has("jalco__checklist__plan__update")));
	assert.ok(!seen.at(-1)!.text.includes("work of several steps"));

	const open = await h.harness(context);
	const settings = await h.host.registry(SessionSettings, context);
	const known = settings.value;
	assert.ok(known?.known);
	const [helper] = [...known.conversations].find(([, { name }]) => name === "helper")!;
	h.respond(long());
	const id = await open.submit(
		helper,
		{ text: "Once more.", requestId: uuidv7(), author: { kind: "person", person: "ann" as never, name: "Ann" } },
		context,
	);
	assert.equal((await (await open.durable.submission(id, context))!.wait(context)).status, "done");
	assert.equal(seen.length, 12);
	assert.ok(seen.at(-1)!.text.includes("Once more.") && !seen.at(-1)!.text.includes("work of several steps"));
});
