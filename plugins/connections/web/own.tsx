// A service nobody offers here: from the address of its MCP server, or as a connector the person's agent writes.
import { useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { Mine } from "../contract.ts";
import { SparklesIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Button, ErrorLine, Field, Input, Loading } from "../primitives.web.ts";
import type { Look } from "./add.tsx";
import { BuildForm } from "./build.tsx";
import { McpIcon } from "./mcp-icon.tsx";
import { Pending, Sheet } from "./parts.tsx";
import { SuggestingOff } from "./written.tsx";

/** The two ways to add one's own, each with a sheet of its own. */
export function AddYourOwn({ looking }: { readonly looking: Look }) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState<"server" | "agent">();
	const close = () => setOpen(undefined);
	return (
		<>
			<div className="flex flex-wrap gap-2">
				<Button onClick={() => setOpen("server")} size="small" variant="outline">
					<McpIcon />
					{t("ownServerAdd")}
				</Button>
				<Button onClick={() => setOpen("agent")} size="small" variant="outline">
					<SparklesIcon />
					{t("ownAgentAdd")}
				</Button>
			</div>
			{open === "server" ? <ServerSheet looking={looking} onClose={close} /> : null}
			{open === "agent" ? <AgentSheet onClose={close} /> : null}
		</>
	);
}

/** Asks the server at an address what signing in takes. What it finds opens as a page of its own. */
function ServerSheet({ looking, onClose }: { readonly looking: Look; readonly onClose: () => void }) {
	const { t } = useMessages(messages);
	const [address, setAddress] = useState("");
	const [name, setName] = useState("");
	const at = address.trim();
	const pending = at !== "" && looking.at === at;
	return (
		<Sheet line={t("ownServerLine")} onClose={onClose} title={t("ownServer")}>
			<form
				className="flex flex-col gap-4"
				onSubmit={(event) => {
					event.preventDefault();
					if (at !== "" && !pending) void looking.look(at, { name: name.trim() });
				}}
			>
				<Field.Root>
					<Field.Label>{t("addressLabel")}</Field.Label>
					<Input
						autoComplete="off"
						autoFocus
						inputMode="url"
						onChange={(event) => setAddress(event.currentTarget.value)}
						placeholder="https://mcp.example.com/mcp"
						spellCheck={false}
						value={address}
					/>
					<Field.Description>{t("ownServerNote")}</Field.Description>
				</Field.Root>
				<Field.Root>
					<Field.Label>{t("ownName")}</Field.Label>
					<Input
						autoComplete="off"
						maxLength={80}
						onChange={(event) => setName(event.currentTarget.value)}
						value={name}
					/>
				</Field.Root>
				<ErrorLine text={at !== "" && looking.failed?.at === at ? t(looking.failed.why) : undefined} />
				<div className="flex justify-end gap-2">
					<Button onClick={onClose} variant="ghost">
						{t("cancel")}
					</Button>
					<Pending disabled={at === ""} pending={pending} type="submit">
						{t("pasteSend")}
					</Pending>
				</div>
			</form>
		</Sheet>
	);
}

/** The person says what they need, and a session starts in which their agent writes it. */
function AgentSheet({ onClose }: { readonly onClose: () => void }) {
	const { t } = useMessages(messages);
	const mine = useHeld(Mine, {}, ["suggesting"]);
	const on = mine.kind === "ready" ? mine.held.data.suggesting : undefined;
	return (
		<Sheet line={t("ownAgentLine")} onClose={onClose} title={t("ownAgent")}>
			{mine.kind === "loading" ? <Loading>{t("pageLoading")}</Loading> : null}
			{mine.kind === "failed" ? <ErrorLine text={mine.error} /> : null}
			{on === false ? <SuggestingOff /> : null}
			{on ? <BuildForm onClose={onClose} /> : null}
		</Sheet>
	);
}
