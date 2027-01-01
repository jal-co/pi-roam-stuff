// Asks a model the session's chats don't run on. Pi Roam gives a session's code only the models its chats use, so this one
// is asked of its provider here, as Pi Roam's own requests are: the kind's request code, the model's definition, the
// provider's auth. That works for providers other plugins bring (Claude relay): Pi Roam's own kinds bind a request to a
// definition only they can read.
import type { Context, contribute, Provider } from "@earendil-works/pi-roam/v1";
import { type ModelId, ModelProvider, SessionModels } from "@earendil-works/pi-roam/v1/providers";
import { type Api, type AssistantMessage, chord, createModels, type HookApi, type Model, type ModelsSimpleStreamOptions, WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import { type InterfaceHeld, thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { ModelProviderCode, type ModelProviderRequests } from "@earendil-works/pi-roam/v1/worker/providers";

type Self = Parameters<Parameters<typeof contribute>[2]>[0];
export type Ask = (messages: Parameters<HookApi["models"]["completeSimple"]>[1], options: ModelsSimpleStreamOptions) => Promise<AssistantMessage>;

/** The ways to ask model `model`, the nearest provider first; each is only made when the one before it failed. `context` is the harness's. */
export function asksOf(self: Self): (model: string, context: Context) => AsyncGenerator<Ask> {
	const session = self.registry(WorkerRuntime).value.session;
	const code = self.registry(ModelProviderCode);
	/** Each kind's request code, loaded once. */
	const loaded = new WeakMap<ModelProviderRequests, Promise<Provider>>();
	const load = (requests: ModelProviderRequests) => {
		const known = loaded.get(requests) ?? requests.load();
		loaded.set(requests, known);
		known.catch(() => loaded.delete(requests));
		return known;
	};
	let held: readonly InterfaceHeld<typeof ModelProvider>[] = [];
	thingHarness(self, ModelProvider, (things) => {
		held = things;
		return {};
	});
	return async function* (wanted, context) {
		for (const { thing, kind, ref } of held.toReversed()) {
			const requests = code.value.get(kind)?.value;
			if (requests === undefined || ref.authorize === undefined || kind.startsWith("pi.providers.")) continue;
			const model = await chord(async (ctx) => (await ctx.get(SessionModels, { workspace: session, agents: "own" })).definition!({ provider: thing, model: wanted as ModelId }, ctx), context).catch(() => undefined);
			if (model === undefined) continue;
			const provider = await load(requests);
			const auth = await ref.authorize({}, context);
			const models = createModels();
			models.setProvider({ ...provider, auth: { apiKey: { name: provider.name, resolve: async () => auth } } });
			// The definition is pi-ai's `Model`, which the wire's schema can't say.
			const asked = { ...(model as Model<Api>), provider: provider.id };
			yield (messages, options) => models.completeSimple(asked, messages, options);
		}
	};
}
