import { frictionPlugin } from "./plugin.ts";

const times = (count: number) => (count === 1 ? "Once" : count === 2 ? "Twice" : `${count} times`);
const chats = (count: number) => (count === 1 ? "1 chat" : `${count} chats`);

export const messages = frictionPlugin.messages({
	en: {
		title: "Friction",
		open: "Open friction",
		loading: "Loading…",
		noAccess: "Only this Pi's owner can read this: it quotes from every chat.",
		unchecked: "Your messages aren't being checked for corrections",
		openTab: "Open",
		settledTab: "Handled",
		emptyTitle: "Nothing keeps getting in the way",
		emptyNote: "What fails again and again in your chats, and what you have to correct, shows up here.",
		noneSettled: "What you send to fix or dismiss goes here.",
		blocked: (gate: string) => `Blocked: ${gate}`,
		hung: "Commands that hang",
		hungWaiting: "Commands that wait in a loop until they're stopped",
		missingCommand: (name: string) => `${name} isn't installed`,
		missingTool: (name: string) => `Calls a tool that doesn't exist: ${name}`,
		wrongArguments: (name: string) => `Calls ${name} the wrong way`,
		missingFile: (name: string) => `Opens a file that isn't there: ${name}`,
		sameFailure: (name: string) => `Repeats a failing call: ${name}`,
		often: (count: number, across: number) => `${times(count)} in ${chats(across)}`,
		queued: "To fix",
		dismissed: "Dismissed",
		since: (count: number) => `${count} more since`,
		dismiss: "Dismiss",
		back: "Put back",
		examples: "Examples",
		openChat: "Open chat",
		fixText: (problem: string, often: string, example: string) => `${problem}. ${often} in the last 30 days.${example === "" ? "" : ` For example: ${example}`} Find the cause and propose the smallest fix.`,
	},
});
