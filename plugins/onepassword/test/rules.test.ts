// Without a server: which commands read with `op`, which field and item a name means, and what a yes covers.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { PageItem, PageState } from "../contract.ts";
import { allow, missingOf, spend, takeBack, unset } from "../grants.ts";
import { groupsOf, keyOf } from "../groups.ts";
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

const listed = (id: string, title: string, category: string, added: string): PageItem => ({ vault: "vaultagents1", item: `item${id}`, title, vaultName: "Agents", category, added });

it("groups by 1Password's category, with what is allowed first, and tells two of one name apart", () => {
	const items = [
		listed("aaaa", "Shop", "LOGIN", "2026-03-02T12:00:00Z"),
		listed("bbbb", "Shop", "LOGIN", "2026-04-05T12:00:00Z"),
		listed("cccc", "Stock", "API_CREDENTIAL", "2026-03-02T12:00:00Z"),
		listed("dddd", "Stock", "API_CREDENTIAL", "2026-03-02T12:00:00Z"),
		listed("eeee", "Mail", "CREDIT_CARD", "2026-03-02T12:00:00Z"),
	];
	const left = { vault: "vaultagents1", item: "itemgone", title: "Old key", vaultName: "Agents", at: at(0) };
	const state: PageState = { trouble: null, own: false, askFirst: true, items, always: [left] };
	const listFor = (query: string) => {
		const { allowed, groups } = groupsOf(state, query, new Set([keyOf(items[4]!)]));
		return [allowed.map(({ title }) => title), ...groups.map(({ name, rows }) => `${name}: ${rows.map(({ item }) => item).join()}`)];
	};
	assert.deepEqual(listFor(""), [["Old key", "Mail"], "API credentials: itemcccc,itemdddd", "Logins: itemaaaa,itembbbb"]);
	assert.deepEqual(listFor("stock"), [[], "API credentials: itemcccc,itemdddd"]);
	const details = groupsOf(state, "", new Set()).groups.flatMap(({ rows }) => rows.map(({ detail }) => detail));
	assert.equal(new Set(details).size, 5, "all differ");
	assert.match(details[0]!, /2026, ID …cccc$/);
	assert.match(details[2] ?? "", /^$/, "a name of its own says nothing");
	assert.match(details[3]!, /2026$/);
});
