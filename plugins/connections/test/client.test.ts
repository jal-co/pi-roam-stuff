// Which sign-ins need a key from Google first.
import assert from "node:assert/strict";
import { it } from "node:test";
import { hasClient, sameGoogle } from "../client.ts";

it("knows one Google account by each way to write its address", () => {
	assert.ok(sameGoogle("Ada.K+pi@googlemail.com", "adak@gmail.com"));
	assert.ok(sameGoogle("Ada@Work.example ", "ada@work.example"));
	assert.ok(!sameGoogle("a.da@work.example", "ada@work.example"), "dots count anywhere else");
	assert.ok(!sameGoogle("ada@gmail.com", "ada@gmail.com.example"));
});

it("asks a private address for a key of its own, also where a company's is there", () => {
	assert.ok(hasClient("google", "ada@work.example", [], true));
	assert.ok(!hasClient("google", "ada@work.example", ["kim@work.example"], false));
	assert.ok(!hasClient("google", "ada@gmail.com", [], true));
	assert.ok(hasClient("google", "a.da@gmail.com", ["ada@gmail.com"], false));
});
