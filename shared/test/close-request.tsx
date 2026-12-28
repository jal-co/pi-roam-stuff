import { sidePaneId, tabArea } from "./tabs.tsx";

export function closeTabFixture(part: string) {
	const bare = sidePaneId(part);
	const routed = sidePaneId(part, ["background/route", "detail"]);
	const locked = sidePaneId(part, ["locked"]);
	const similar = sidePaneId(`${part}-other`, ["route"]);
	return {
		...tabArea(similar, [bare, locked, sidePaneId("rcarmo.other.pane"), routed], [locked]),
		expected: [bare, routed],
	};
}
