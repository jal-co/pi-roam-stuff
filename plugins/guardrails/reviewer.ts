// The model that checks. Where no provider has the reviewer's or it fails, the chat's own model checks.

import type { Context, contribute } from "@earendil-works/pi-roam/v1";
import type { HookApi } from "@earendil-works/pi-roam/v1/worker";
import { type Ask, asksOf } from "./ask-model.ts";
import { REVIEWER_PROMPT } from "./prompt.ts";
import { type Evidence, readVerdict, requestText, type Verdict } from "./review.ts";
import type { Config } from "./rules.ts";

type Self = Parameters<Parameters<typeof contribute>[2]>[0];
export type Review = (config: Config, evidence: readonly Evidence[], request: Parameters<typeof requestText>[1], api: HookApi, context: Context) => Promise<Verdict>;

export function reviewerOf(self: Self): Review {
	const reviewers = asksOf(self);

	/** The ways to ask, best first; each is only made when the one before it failed. */
	async function* asks(config: Config, api: HookApi, context: Context): AsyncGenerator<Ask> {
		yield* reviewers(config.model, context);
		const own = (await api.agent(context)).model;
		const model = own === undefined ? undefined : api.models.getModel(own.provider, own.modelId);
		if (model !== undefined) yield (messages, options) => api.models.completeSimple(model, messages, options);
	}

	return async (config, evidence, request, api, context) => {
		let failed: unknown = new Error("no model to ask");
		const content = requestText(evidence, request);
		for await (const ask of asks(config, api, context)) {
			const timeout = AbortSignal.timeout(config.timeoutMs);
			const signal = context.abortSignal === undefined ? timeout : AbortSignal.any([context.abortSignal, timeout]);
			try {
				const answer = await ask(
					{ systemPrompt: config.prompt ?? REVIEWER_PROMPT, messages: [{ role: "user", content, timestamp: Date.now() }] },
					{ signal, reasoning: config.effort, cacheRetention: "none" },
				);
				if (timeout.aborted) throw new Error("it took too long");
				if (answer.stopReason === "error" || answer.stopReason === "aborted") throw new Error(answer.errorMessage ?? "it was stopped");
				return readVerdict(answer.content.map((part) => (part.type === "text" ? part.text : "")).join(""));
			} catch (error) {
				context.abortSignal?.throwIfAborted();
				failed = error;
			}
		}
		throw failed;
	};
}
