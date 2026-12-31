// One connected account, named with `@` in a message. It tells the agent which one to use and gives it nothing.
import { obj, type Static, str } from "@earendil-works/pi-roam/v1";
import { defineMentionType } from "@earendil-works/pi-roam/v1/mentions";
import { AccountId } from "./activity.ts";
import { connectionsPlugin } from "./stored.ts";

const Named = obj({
	/** The service as people call it. */
	service: str({ min: 1, max: 80 }),
	account: AccountId,
});
export type Named = Static<typeof Named>;
export const AccountMention = defineMentionType(connectionsPlugin.id("account"), Named);
