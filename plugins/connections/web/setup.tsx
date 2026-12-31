// Getting a key from Google: the person makes a client there and gives Pi its file. The file is read here only to say at
// once when it is the wrong one; it goes to Pi's Secrets through the sign-in's own secret question.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useRef, useState } from "react";
import { type ClientProblem, readClient } from "../client.ts";
import { cn } from "../cn.ts";
import { CheckIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Badge, Button, ErrorLine, Input } from "../primitives.web.ts";
import { PROVIDER_TITLES, SERVICES } from "../services.ts";
import { Outside, Sheet, Step, StepList } from "./parts.tsx";

/**
 * Google's Personal mode: one page that turns the services on and makes a client only this account can sign in with. It
 * needs no review, and its sign-ins don't end after a week.
 */
const personal = (address: string) => {
	const url = new URL("https://console.cloud.google.com/auth/overview/personal");
	url.search = new URLSearchParams({
		apis: "ws,wsmcp,tasksmcp",
		clientType: "desktop",
		isAgent: "true",
		authuser: address,
	}).toString();
	return url.href;
};
const APIS = `https://console.cloud.google.com/flows/enableapi?apiid=${Object.values(SERVICES)
	.flatMap(({ apis }) => apis)
	.join(",")}`;
const NEW_CLIENT = "https://console.cloud.google.com/auth/clients/create";

export function Setup({
	address,
	everyone,
	onClose,
	onKept,
	onReady,
}: {
	/** The account the key is for. */
	readonly address: string;
	/** Whether it starts with the key for all accounts. */
	readonly everyone: boolean;
	readonly onClose: () => void;
	/** Signs in with the key Pi has for all accounts, `undefined` where there is none or it isn't a choice. */
	readonly onKept: (() => void) | undefined;
	/** Called in the press, with the file's text, and whether it is for all accounts. */
	readonly onReady: (file: string, everyone: boolean) => void;
}) {
	const { t } = useMessages(messages);
	const input = useRef<HTMLInputElement>(null);
	const [all, setAll] = useState(everyone);
	const [file, setFile] = useState<string>();
	const [problem, setProblem] = useState<ClientProblem>();
	const [over, setOver] = useState(false);
	const by = PROVIDER_TITLES.google;
	const take = (text: string) => {
		const client = readClient("google", text);
		setProblem(typeof client === "string" ? client : undefined);
		setFile(typeof client === "string" ? undefined : text);
	};
	const read = async (chosen: File | undefined) => {
		if (chosen) take(chosen.size > 20_000 ? "" : await chosen.text());
	};
	const change = (to: boolean) => {
		setAll(to);
		setFile(undefined);
		setProblem(undefined);
	};
	return (
		<Sheet
			line={all ? t("setupAllLine") : t("setupLine", address)}
			onClose={onClose}
			title={t(all ? "setupAllTitle" : "setupTitle", by)}
		>
			{/* A file let go beside the box counts too: the browser would open it instead of this page. */}
			{/* biome-ignore lint/a11y/noStaticElementInteractions: choosing the file with a button does the same. */}
			<div
				className="flex flex-col gap-5"
				onDragLeave={(event) => {
					if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
				}}
				onDragOver={(event) => {
					event.preventDefault();
					setOver(true);
				}}
				onDrop={(event) => {
					event.preventDefault();
					setOver(false);
					void read(event.dataTransfer.files[0]);
				}}
			>
				<StepList>
					{all ? (
						<>
							<Step title={t("stepApis")}>
								<Outside href={APIS} variant="outline">
									{t("stepApisLink")}
								</Outside>
							</Step>
							<Step title={t("stepClient")}>
								<Outside href={NEW_CLIENT} variant="outline">
									{t("stepClientLink")}
								</Outside>
							</Step>
						</>
					) : (
						<>
							<Step line={t("stepKeyLine", address)} title={t("stepKey")}>
								<Outside href={personal(address)} variant="outline">
									{t("stepKeyLink")}
								</Outside>
							</Step>
							<Step
								line={
									<>
										{t("stepSaveLine")} <code>client_secret</code>.
									</>
								}
								title={t("stepSave")}
							/>
						</>
					)}
					<Step title={t("stepFile")}>
						<input
							accept=".json,application/json"
							aria-label={t("chooseFile")}
							hidden
							onChange={async (event) => {
								const field = event.currentTarget;
								await read(field.files?.[0]);
								// The same file can be chosen again.
								field.value = "";
							}}
							ref={input}
							type="file"
						/>
						{file ? (
							<Badge role="status" tone="positive">
								<CheckIcon /> {t("fileRead")}
							</Badge>
						) : (
							<div
								className={cn(
									"flex w-full flex-col items-center gap-3 rounded-lg border border-dashed border-input p-4",
									over && "border-ring bg-muted",
								)}
							>
								<span className="text-muted-foreground">{t("dropFile")}</span>
								<div className="flex w-full flex-wrap items-center gap-2">
									<Button onClick={() => input.current?.click()} variant="outline">
										{t("chooseFile")}
									</Button>
									{/* Never holds what was pasted: a client file has a secret in it. */}
									<Input
										aria-label={t("pasteFile")}
										autoComplete="off"
										className="min-w-40 flex-1"
										onChange={() => {}}
										onPaste={(event) => {
											event.preventDefault();
											take(event.clipboardData.getData("text"));
										}}
										placeholder={t("pasteFile")}
										value=""
									/>
								</div>
							</div>
						)}
						<ErrorLine text={problem && t(problem)} />
					</Step>
				</StepList>
				<div className="flex flex-wrap items-center gap-2">
					{everyone ? null : (
						<Button
							className="-ms-2 me-auto"
							onClick={() => {
								if (!onKept) return change(!all);
								onKept();
								onClose();
							}}
							variant="ghost"
						>
							{onKept ? t("useKept") : all ? t("forOne", address) : t("forAll")}
						</Button>
					)}
					<div className="ms-auto flex gap-2">
						<Button onClick={onClose} variant="ghost">
							{t("cancel")}
						</Button>
						<Button
							disabled={!file}
							onClick={() => {
								if (file) onReady(file, all);
								onClose();
							}}
						>
							{t("toProvider", by)}
						</Button>
					</div>
				</div>
			</div>
		</Sheet>
	);
}
