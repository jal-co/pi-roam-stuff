// Where the page of the connections is on a real server.
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	until,
	Workspace,
} from "@earendil-works/pi-roam/v1";
import { type PagePerson, type TestServer, within } from "@earendil-works/pi-roam/v1/testing";
import { Mine } from "../contract.ts";

export async function addressOf(t: TestServer, person: PagePerson, piece = ""): Promise<string> {
	return (await t.client(person, context)).root(async (ctx: Ctx<PiRoamPrincipal>) => {
		const thing = await until((await ctx.get(Mine, {})).thing, (one) => one !== "", within("the thing", ctx));
		const { info } = await ctx.get(Workspace, { workspace: PI_WORKSPACE });
		const { workspace } = await until(info, (one) => one !== undefined, within("Pi", ctx));
		return `/w/${workspace}/t/${thing}${piece ? `/-/${piece}` : ""}?app=pi.coding.app`;
	}, context);
}
