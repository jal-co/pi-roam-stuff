// The page's address: what stands beside the list, and the way there from anywhere in Pi.
import { PI_WORKSPACE, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { type RouteShape, useHeld, useLinks, useRolePlaces } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ConnectionsId, Mine } from "../contract.ts";
import type { ServiceId } from "../services.ts";

/** The place whose accounts are meant, left out for the person's own. */
export interface Shared {
	readonly workspace: WorkspaceId;
	readonly thing: ConnectionsId;
}
export type Page =
	| { readonly kind: "overview" }
	| { readonly kind: "service"; readonly service: ServiceId; readonly shared?: Shared }
	| { readonly kind: "connect"; readonly service: ServiceId; readonly another?: true; readonly shared?: Shared }
	/** `pack`: the one whose service is asked for its address at once. */
	| { readonly kind: "add"; readonly words?: string; readonly pack?: string }
	/** Goes on to where the service of this name is connected, once Pi knows how. */
	| { readonly kind: "start"; readonly name: string };
export const OVERVIEW: Page = { kind: "overview" };

/** Anything unknown is the first page. */
export const shape: RouteShape<Page> = {
	parse: (segments) => {
		const [first, workspace, thing] = segments;
		const isShared = first === "shared" && workspace !== undefined && thing !== undefined;
		const shared = isShared
			? { shared: { workspace: workspace as WorkspaceId, thing: thing as ConnectionsId } }
			: undefined;
		const [kind, name, more, ...rest] = shared ? segments.slice(3) : segments;
		const page = (value: Page) => ({ value, inner: [] });
		if (rest.length > 0) return undefined;
		if (kind === undefined && !shared) return page(OVERVIEW);
		if (kind === "service" && name && more === undefined) return page({ kind, service: name, ...shared });
		if (kind === "connect" && name && (more === undefined || more === "another"))
			return page({ kind, service: name, ...(more ? { another: true as const } : {}), ...shared });
		if (shared) return undefined;
		if (kind === "add") return page({ kind, ...(name ? { words: name } : {}), ...(more ? { pack: more } : {}) });
		if (kind === "start" && name && more === undefined) return page({ kind, name });
		return undefined;
	},
	format: (page) => {
		switch (page.kind) {
			case "overview":
				return [];
			case "add":
				return ["add", ...(page.words ? [page.words, ...(page.pack ? [page.pack] : [])] : [])];
			case "start":
				return ["start", page.name];
			case "service":
			case "connect":
				return [
					...(page.shared ? ["shared", page.shared.workspace, page.shared.thing] : []),
					page.kind,
					page.service,
					...(page.kind === "connect" && page.another ? ["another"] : []),
				];
		}
	},
};

/** The page is a view of the one thing everybody's own accounts hang on. `undefined` while it is being found. */
export function useConnectionsPage() {
	const links = useLinks();
	const route = useRoute();
	// Every place has it, so whoever can't open Pi itself sees it from the highest place they can.
	const seen = useRolePlaces(PI_WORKSPACE, { containers: true });
	const [place] = seen.kind === "ready" ? [...seen.rows].sort((a, b) => a.path.length - b.path.length) : [];
	const mine = useHeld(Mine, {}, ["thing"]);
	const thing = mine.kind === "ready" ? mine.held.data.thing : "";
	if (!place || thing === "") return undefined;
	const target = { kind: "thing", workspace: place.workspace, thing: thing as ThingId } as const;
	const to = (page: Page) => ({ kind: "app", app: CodingApp, piece: shape.format(page) }) as const;
	return {
		href: (page: Page = OVERVIEW) => links.href(target, to(page)),
		open: (page: Page = OVERVIEW) => links.open(target, to(page)),
		shown: route.kind === "target" && route.target.kind === "thing" && route.target.thing === thing,
	};
}
