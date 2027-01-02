// What counts as friction in a conversation's entries, and how the small model's answer is read.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EntryRecord } from "@earendil-works/pi-roam/v1/worker";
import { failuresIn, masked, saidIn } from "../detect.ts";
import { foundIn, judgeText, readJudged, readMatched } from "../judge.ts";

/** A call and what it answered, as two entries. */
const call = (id: number, name: string, args: object, text: string, more: object = { isError: true }) =>
	[
		{ id, kind: "pi.assistant", model: [{ role: "assistant", content: [{ type: "toolCall", id: `c${id}`, name, arguments: args }] }] },
		{ id: id + 1, kind: "pi.tool-result", model: [{ role: "toolResult", toolCallId: `c${id}`, toolName: name, content: [{ type: "text", text }], timestamp: id, ...more }] },
	] as unknown as EntryRecord[];
const bash = (id: number, command: string, text: string, more?: object) => call(id, "bash", { command }, text, more);
const found = (entries: EntryRecord[], from = 0) => failuresIn(entries, from).map(({ kind, subject }) => `${kind}: ${subject}`);

it("names what stood in the way", () => {
	assert.deepEqual(found(bash(1, "git push", "[error] Tool call blocked: Git push: you weren't asked to.")), ["blocked: Git push"]);
	assert.deepEqual(found(bash(1, "cat .env", "Tool call blocked: it holds a [hidden: <name>] marker, which would")), ["blocked: it holds a [hidden: <name>] marker"]);
	assert.deepEqual(found(bash(1, "pnpm dev", "[error] Command timed out after 120 seconds")), ["hung: command"]);
	assert.deepEqual(found(bash(1, "until test -f x; do sleep 2; done", "Command timed out after 120 seconds")), ["hung: waiting"]);
	assert.deepEqual(found(bash(1, "cd x && ffmpeg -i a", "/bin/bash: line 1: ffmpeg: command not found\n[error] Command exited with code 127")), ["missing-command: ffmpeg"]);
	assert.deepEqual(found(call(1, "codemode", {}, "TypeError: tools.pi__x__list does not exist. Did you mean")), ["missing-tool: pi__x__list"]);
	assert.deepEqual(found(call(1, "codemode", {}, 'Error: Validation failed for tool "a__b":\n  - note: missing')), ["wrong-arguments: a__b"]);
	assert.deepEqual(found(call(1, "read", { path: "/a/b/c.ts" }, "ENOENT: no such file or directory, open '/a/b/c.ts'")), ["missing-file: b/c.ts"]);
});

it("leaves a red test alone until the very same call fails again", () => {
	const once = bash(1, "cd app && pnpm test", "1 failed\n[error] Command exited with code 1");
	assert.deepEqual(found(once), []);
	assert.deepEqual(found([...once, ...bash(3, "pnpm test other", "1 failed")]), []);
	assert.deepEqual(found([...once, ...bash(3, "cd app && pnpm test", "1 failed")]), ["same-failure: pnpm test"]);
});

it("counts a stop as a hang only after a long wait, and nothing that worked", () => {
	assert.deepEqual(found(bash(1, "make", "[error] Tool bash was aborted", { isError: true, durationMs: 4_000 })), []);
	assert.deepEqual(found(bash(1, "make", "[error] Tool bash was aborted", { isError: true, durationMs: 300_000 })), ["hung: command"]);
	assert.deepEqual(found(bash(1, "cat log", "ffmpeg: command not found", { isError: false })), []);
});

it("reports only what is new, with what came before it in mind", () => {
	const entries = [...bash(1, "make", "no"), ...bash(3, "make", "no"), ...bash(5, "make", "no")];
	assert.deepEqual(failuresIn(entries, 5).map(({ entry }) => entry), [6]);
});

it("keeps keys out of the log", () => {
	assert.equal(masked('curl -H "Authorization: Bearer abcdefghijkl" x'), 'curl -H "Authorization: Bearer …" x');
	assert.equal(masked("API_KEY=abcdef123456 run"), "API_KEY=… run");
	assert.equal(masked("login ghp_abcdefghijklmnop"), "login …");
	assert.equal(masked('echo "$API_TOKEN"'), 'echo "$API_TOKEN"');
});

const input = (id: number, kind: "person" | "agent", text: string) =>
	({ id, kind: "pi.harness.input", data: { author: { kind, person: "p", name: "Ann" } }, model: [{ role: "user", content: [{ type: "text", text: `<sender kind="${kind}"/>` }, { type: "text", text }], timestamp: id }] }) as unknown as EntryRecord;
const says = (id: number, text: string) => ({ id, kind: "pi.assistant", model: [{ role: "assistant", content: [{ type: "text", text }] }] }) as unknown as EntryRecord;

it("hears a person's answers to the agent, not the first wish or another agent's words", () => {
	const said = saidIn([input(1, "person", "Fix it"), says(2, "Pushed."), input(3, "agent", "Update"), input(4, "person", "I said don't push")], 0);
	assert.deepEqual(said.map(({ entry, before }) => ({ entry, before })), [{ entry: 4, before: "Pushed." }]);
	assert.match(said[0]!.text, /I said don't push/);
	assert.deepEqual(saidIn([says(2, "Pushed."), input(3, "person", "No")], 4), []);
});

it("takes the model's findings that name a message and a problem", () => {
	const said = [{ entry: 7, at: 70, before: "", text: "I  said no" }];
	const known = [{ id: "said:pushes", subject: "Pushes unasked" }];
	assert.match(judgeText(said, known), /1\. Pushes unasked/);
	const read = (answer: string) => readJudged(answer, said, known);
	assert.deepEqual(read('```json\n{"found":[{"message":1,"kind":"repeated","known":1}]}\n```'), [{ kind: "repeated", subject: "Pushes unasked", detail: "I said no", entry: 7, at: 70, known: "said:pushes" }]);
	assert.deepEqual(read('{"found":[{"message":1,"kind":"corrected","problem":"Edits the wrong file"}]}').map(({ subject, known: same }) => [subject, same]), [["Edits the wrong file", undefined]]);
	assert.deepEqual(read('{"found":[{"message":2,"kind":"corrected","problem":"x"},{"message":1,"kind":"rude","problem":"x"},{"message":1,"kind":"corrected"},null]}'), []);
	assert.throws(() => read("I found nothing"));
});

it("tells each batch what the one before it found", async () => {
	const said = Array.from({ length: 21 }, (_, n) => ({ entry: n + 1, at: n, before: "", text: "No" }));
	const answers = ['{"found":[{"message":1,"kind":"corrected","problem":"Pushes unasked"}]}', '{"found":[{"message":1,"kind":"repeated","known":1}]}'];
	const asked: string[] = [];
	const found = [];
	for await (const each of foundIn(said, [], async (text) => answers[asked.push(text) - 1]!)) found.push(...each);
	assert.match(asked[1]!, /1\. Pushes unasked/);
	assert.deepEqual(found.map(({ entry, known }) => [entry, known]), [[1, undefined], [21, "said:pushes unasked"]]);
});

it("matches what was found with what is known", () => {
	const known = [{ id: "said:a", subject: "A" }, { id: "said:b", subject: "B" }];
	assert.deepEqual(readMatched('{"same":[{"new":2,"known":1},{"new":1,"known":9},null]}', known, ["X", "Y"]), [null, "said:a"]);
});
