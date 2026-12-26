// The Linear key and each team's repository folder, as the owner sets them on the board. No key is ever read back.
import { arr, method, obj, oneOf, Server, type Static, str } from "@earendil-works/pi-roam/v1";
import { BoardId } from "./contract.ts";
import { commandPlugin } from "./plugin.ts";

/** What the board says while there is no key. */
export const NOT_SET_UP = "Linear isn't set up.";

export const TeamFolder = obj({ team: str({ max: 40 }), folder: str({ max: 1000 }) });
export type TeamFolder = Static<typeof TeamFolder>;

export const LinearState = obj({
	/** Where the key comes from: `file` is `~/.config/roam/linear.json`, for a setup without the board. */
	key: oneOf("none", "file", "reference", "pasted"),
	/** The 1Password reference (`op://vault/item/field`), or empty. */
	reference: str(),
	folders: arr(TeamFolder),
});
export type LinearState = Static<typeof LinearState>;

export const setupMethods = {
	read: method(obj({}), LinearState),
	/** Tries a new key at Linear, then keeps it with the folders. An empty `reference` and `pasted` keep the key there is. */
	save: method(obj({ board: BoardId, reference: str({ max: 500 }), pasted: str({ max: 500 }), folders: arr(TeamFolder, { max: 100 }) }), LinearState),
};

/** For an owner of the Pi. */
export const LinearSetup = commandPlugin.remote("linear-setup", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	methods: setupMethods,
});
