// A person's wish for a connector, and the session it starts: with their own agent, for them alone, since only there may
// an agent suggest one. Their wish is its first message, with what the agent should do and read.
import {
	type Ctx,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	uuidv7,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHost, useLinks, useMessages, useRolePlaces } from "@earendil-works/pi-roam/v1/web";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { FirstLogin, useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { useRef, useState } from "react";
import { messages } from "../messages.ts";
import { Button, ErrorLine, Field, Textarea } from "../primitives.web.ts";
import { Pending } from "./parts.tsx";

const MAKES_SESSION = { makes: SessionWorkspace } as const;

/** The place nearest to Pi itself where the person may start a session. */
export function BuildForm({ onClose }: { readonly onClose: () => void }) {
	const { t } = useMessages(messages);
	const places = useRolePlaces(PI_WORKSPACE, MAKES_SESSION);
	if (places.kind === "loading") return null;
	const [place] = places.kind === "ready" ? [...places.rows].sort((a, b) => a.path.length - b.path.length) : [];
	return place ? <BuildAt onClose={onClose} place={place.workspace} /> : <p>{t("ownNoSession")}</p>;
}

function BuildAt({ onClose, place }: { readonly onClose: () => void; readonly place: WorkspaceId }) {
	const { t } = useMessages(messages);
	const host = useHost();
	const links = useLinks();
	const action = useAction();
	const [wish, setWish] = useState("");
	const offered = useSessionModels(place, "new");
	const nearest = useNearestDefaults(place);
	const known = offered.kind !== "loading" && nearest.kind !== "loading";
	const model =
		(nearest.kind === "ready" ? nearest.defaults?.model : undefined) ??
		firstOffered(offered.kind === "ready" ? offered.rows : undefined);
	/** Once made, a second try sends the same message there instead of making another. */
	const made = useRef<SessionId>(undefined);
	const request = useRef(uuidv7());
	const wanted = wish.trim();
	const start = async () => {
		const result = await action.run((context) =>
			host.root(async (scoped) => {
				const ctx = scoped as unknown as Ctx<PiRoamPrincipal>;
				if (!made.current) {
					const { makeWorkspace } = await ctx.get(Workspace, { workspace: place });
					if (!makeWorkspace) throw new Error(t("ownNoSession"));
					const input = { model, shared: false };
					const { workspace } = await makeWorkspace(
						{ kind: SessionWorkspace.name, name: t("ownSession"), input },
						ctx,
					);
					made.current = sessionOf(workspace);
				}
				const session = made.current;
				const talk = withTicks(await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN }), "send");
				if (!talk) throw new Error(t("ownNoSession"));
				const parts = [t("ownPrompt", wanted)];
				await talk.submit({ parts, whenBusy: "steer", requestId: request.current }, ctx);
				return session;
			}, context),
		);
		if (result.kind === "done")
			links.open({ kind: "workspace", workspace: result.value }, { kind: "app", app: CodingApp });
	};
	return (
		<form
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				if (wanted !== "" && model) void start();
			}}
		>
			<Field.Root>
				<Field.Label>{t("ownWish")}</Field.Label>
				<Textarea
					autoFocus
					maxLength={1000}
					onChange={(event) => setWish(event.currentTarget.value)}
					placeholder={t("ownWishExample")}
					rows={3}
					value={wish}
				/>
				<Field.Description>{t("ownAgentNote")}</Field.Description>
			</Field.Root>
			{known && !model ? (
				<div data-guest-of="connections">
					<FirstLogin workspace={place} />
				</div>
			) : null}
			<ErrorLine text={action.error} />
			<div className="flex justify-end gap-2">
				<Button onClick={onClose} variant="ghost">
					{t("cancel")}
				</Button>
				<Pending disabled={wanted === "" || !model} pending={action.pending} type="submit">
					{t("ownStart")}
				</Pending>
			</div>
		</form>
	);
}
