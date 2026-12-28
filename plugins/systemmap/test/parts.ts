import { fileURLToPath } from "node:url";

/** The plugins System Map draws with. */
export const parts = ["primitives"].map((name) => fileURLToPath(new URL(`../../${name}/`, import.meta.url)));
