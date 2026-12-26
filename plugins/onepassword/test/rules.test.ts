// Without a server: which commands read with `op`, which field and item a name means, and what a yes covers.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import { allow, missingOf, spend, takeBack, unset } from "../grants.ts";
import { fieldOf, itemOf } from "../op.ts";
import { readsWithOp } from "../op-command.ts";
import type { Kept } from "../own.server.ts";

it("knows a command that reads values with op", () => {
	for (const command of ["op read op://a/b/c", 'X="$(op read op://a/b/c)" run', "cd x && op item get Thing --format json", "op --account me item get Thing", "/usr/bin/op run -- env", "echo 1; op inject -i a", "X=`op read x` run"])
		assert.ok(readsWithOp(command), command);
	for (const command of ["op item list", "op --version", "op whoami", "npm run op", "shop read this", "git log --grep 'top item'", "drop run x"])
		assert.ok(!readsWithOp(command), command);
});

const field = (id: string, kind: "secret" | "text" | "code" = "secret") => ({ id, label: id, kind });

it("takes an item's only secret, and asks which when there are several", () => {
	assert.deepEqual(fieldOf([field("a"), field("b", "text")], undefined), field("a"));
	assert.match(String(fieldOf([field("a"), field("b")], undefined)), /which field \(it has: a, b\)/);
	assert.deepEqual(fieldOf([field("a"), field("b")], "B"), field("b"));
	assert.match(String(fieldOf([field("a")], "z")), /no field "z"/);
	assert.match(String(fieldOf([], undefined)), /nothing to use/);
});

const item = (id: string, title: string, vault = "v") => ({ vault, item: id, title, vaultName: vault, category: "" });

it("takes an item by id or title, never one of two", () => {
	const items = [item("1", "Mail"), item("2", "mail", "w"), item("3", "Key")];
	assert.deepEqual(itemOf(items, "key"), items[2]);
	assert.deepEqual(itemOf(items, "2"), items[1]);
	assert.match(String(itemOf(items, "Mail")), /2 items/);
	assert.match(String(itemOf(items, "Ke")), /no item/);
});

const none = (): { -readonly [K in keyof Kept]: Kept[K] } => ({ askFirst: true, account: null, always: [], chats: [], once: [] });
const A = "a" as SessionId;
const B = "b" as SessionId;
const at = (ms: number) => ms as EpochMs;

it("covers one run of one command, a chat, or everything", () => {
	const key = item("1", "Key");
	const other = item("2", "Other");
	const kept = none();
	assert.deepEqual(missingOf(kept, A, "x", [key, key], at(0)), [key]);

	allow(kept, "once", A, "x", [key], at(0));
	assert.equal(spend(kept, A, "y", [key], at(1)), false, "another command");
	assert.equal(spend(kept, B, "x", [key], at(1)), false, "another chat");
	assert.equal(spend(kept, A, "x", [key, other], at(1)), false, "one more item");
	assert.equal(spend(kept, A, "x", [key], at(3_600_000)), false, "an hour later");
	assert.equal(spend(kept, A, "x", [key], at(1)), true);
	assert.equal(spend(kept, A, "x", [key], at(1)), false, "used up");

	allow(kept, "chat", A, "x", [key], at(0));
	assert.deepEqual(missingOf(kept, A, "y", [key], at(0)), []);
	assert.deepEqual(missingOf(kept, B, "y", [key], at(0)), [key]);

	allow(kept, "always", A, "x", [key], at(0));
	assert.deepEqual(missingOf(kept, B, "y", [key, other], at(0)), [other]);

	unset(kept, key);
	assert.deepEqual(missingOf(kept, A, "y", [key], at(0)), [key], "asked again in the chat too");

	allow(kept, "once", A, "x", [key], at(0));
	takeBack(kept, "once", A, "x", [key]);
	assert.deepEqual(missingOf(kept, A, "x", [key], at(0)), [key]);
});
