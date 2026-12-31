// A page of the test's own with the parts these views are drawn with.
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import primitivesWeb from "../../primitives/web.tsx";

export const drawnPage = (options: Parameters<typeof componentPage>[0]) =>
	componentPage({ ...options, facets: [{ name: "jalco.primitives", facet: primitivesWeb }] });

/** Where the page of the connections is: its piece of the address. */
export const piece = () => decodeURIComponent(location.pathname.split("/-/")[1] ?? "");
