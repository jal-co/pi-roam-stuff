// What the server keeps: who may use what, and the sign-in's place in Pi's vault. Never a value of 1Password's.
import { arr, bool, EpochMs, method, nul, obj, SessionId, type Static, str, union } from "@earendil-works/pi-roam/v1";
import { AccountId, FieldRow, HowLong, ItemRef, ItemRow, PageState, Wanted } from "./contract.ts";
import { onePasswordPlugin } from "./plugin.ts";

const Ref = { vault: str(), item: str() };

export const Kept = obj({
	askFirst: bool(),
	account: union([obj({ thing: AccountId, token: str() }), nul()]),
	always: arr(obj({ ...Ref, title: str(), vaultName: str(), at: EpochMs })),
	chats: arr(obj({ ...Ref, session: SessionId })),
	/** For one run of one command. */
	once: arr(obj({ session: SessionId, command: str(), items: arr(obj(Ref)), at: EpochMs })),
});
export type Kept = Static<typeof Kept>;

export const KeptDocument = onePasswordPlugin.document("kept", {
	schema: Kept,
	version: 1,
	persist: true,
	checkpointWhen: () => true,
	initial: () => ({ askFirst: true, account: null, always: [], chats: [], once: [] }),
});

/** The one writer of what is kept, and the one reader of 1Password. Server code only. */
export const Keeper = onePasswordPlugin.local("keeper", {
	version: 1,
	params: {},
	members: {
		search: method(obj({ query: str() }), arr(ItemRow)),
		fields: method(obj({ item: str() }), obj({ item: ItemRow, fields: arr(FieldRow) })),
		fieldsOf: method(ItemRef, arr(FieldRow)),
		missing: method(obj({ session: SessionId, wanted: arr(Wanted), command: str() }), arr(ItemRow)),
		take: method(obj({ session: SessionId, wanted: arr(Wanted), command: str() }), arr(str())),
		/** The value `op://vault/item/field` names, for another plugin's server. */
		read: method(obj({ reference: str() }), str()),
		allow: method(obj({ session: SessionId, how: HowLong, command: str(), items: arr(ItemRow) })),
		takeBack: method(obj({ session: SessionId, how: HowLong, command: str(), items: arr(ItemRow) })),
		askFirst: method(obj({}), bool()),
		overview: method(obj({ fresh: bool() }), PageState),
		signIn: method(obj({ token: str() }), PageState),
		signOut: method(obj({}), PageState),
		setAskFirst: method(obj({ on: bool() }), PageState),
		setAlways: method(obj({ ref: ItemRef, on: bool() }), PageState),
	},
});
