// What the owner's page knows, read once as it opens and again after each change.
import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useState } from "react";
import { Page, type PageState } from "./contract.ts";

const NO_READ = [] as const;

export function useSecretsPage(wanted: boolean) {
	const hold = useHeld(Page, wanted ? {} : undefined, NO_READ);
	const page = hold.kind === "ready" ? hold.held.plain : undefined;
	const [state, setState] = useState<PageState>();
	const { run, pending, error } = useAction(page);
	/** Runs `call`, shows what it answers, and gives it. */
	const act = useCallback(
		async (call: (on: NonNullable<typeof page>, ctx: Parameters<Parameters<typeof run>[0]>[0]) => Promise<PageState>) => {
			if (page === undefined) return undefined;
			const result = await run((ctx) => call(page, ctx));
			if (result.kind !== "done") return undefined;
			setState(result.value);
			return result.value;
		},
		[page, run],
	);
	useEffect(() => {
		void act((on, ctx) => on.read({ fresh: false }, ctx));
	}, [act]);
	const refused = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? hold.why : undefined;
	return { page, state, act, pending, error: error ?? refused };
}
