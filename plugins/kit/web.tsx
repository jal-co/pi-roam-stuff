// Offers every component of the kit by its name, for the plugins that draw with them (their `kit/kit.js` names the same).
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Components, componentOf, plugin } from "@earendil-works/pi-roam/v1/web";
import type { ComponentEntry } from "@earendil-works/pi-roam/v1/web/kit";
import type { ComponentType } from "react";
import "./kit/kit.css";
import * as kit from "./kit/kit.js";

const shared = plugin("jalco.kit");
const kebab = (name: string) => name.replace(/(?!^)([A-Z])/g, "-$1").toLowerCase();

const entries = Object.entries(kit)
	.filter(([name]) => /^[A-Z]/.test(name))
	.map(([name, component]): ComponentEntry => componentOf(shared.component(kebab(name)), component as ComponentType<object>));

export default defineFacet((_host, self) => {
	self.contribute(Components, entries);
});
