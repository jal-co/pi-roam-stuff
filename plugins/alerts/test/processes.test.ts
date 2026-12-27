import assert from "node:assert/strict";
import { it } from "node:test";
import { readProcesses, secondsOf } from "../processes.ts";

it("reads the times of ps on Linux and macOS", () => {
	assert.deepEqual(["00:00:07", "2-01:00:00", "0:01.25", "12:30"].map(secondsOf), [7, 176_400, 1.25, 750]);
});

it("counts the commands of this agent with what they started, and nothing older", () => {
	const listed = `90 10
   10    1    01:00:00 00:09:00
   20   10       50:00 00:05:00
   30   10       01:00 00:00:02
   31   30       00:59 00:00:03
   90   10       00:00 00:00:00
   91   90       00:00 00:00:00
   40    1       00:30 00:01:00`;
	assert.deepEqual(readProcesses(listed, 60), { processes: "30 31", cpu: 5 });
});
