// Registering Pi at Microsoft: the person makes an app there once and gives Pi its ID. It has no secret, and lets in
// accounts of any company and private ones.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import { readClient } from "../client.ts";
import { messages } from "../messages.ts";
import { Button, ErrorLine, Input } from "../primitives.web.ts";
import { Copy, Outside, Sheet, Step, StepList } from "./parts.tsx";

const REGISTER = "https://entra.microsoft.com";
/** As Microsoft's page calls it, in whatever language. */
const KIND = "Any Entra ID Tenant + Personal Microsoft accounts";
/** Microsoft takes any port there. */
const RETURN = "http://localhost";

export function MicrosoftSetup({
	onClose,
	onReady,
}: {
	readonly onClose: () => void;
	/** Called in the press, with the app's ID. */
	readonly onReady: (id: string) => void;
}) {
	const { t } = useMessages(messages);
	const [id, setId] = useState("");
	const label = useId();
	const client = readClient("microsoft", id);
	const wrong = id.trim().length >= 36 && typeof client === "string";
	const go = () => {
		if (typeof client === "string") return;
		onReady(client.id);
		onClose();
	};
	return (
		<Sheet line={t("msLine")} onClose={onClose} title={t("msTitle")}>
			<div className="flex flex-col gap-5">
				<StepList>
					<Step line={t("msOpenLine")} title={t("msOpen")}>
						<Outside href={REGISTER} variant="outline">
							{t("msOpenLink")}
						</Outside>
					</Step>
					<Step line={t("msKindLine")} title={t("msKind")}>
						<strong className="font-medium">{KIND}</strong>
					</Step>
					<Step line={t("msReturnLine")} title={t("msReturn")}>
						<div className="flex items-center gap-1">
							<code>{RETURN}</code>
							<Copy value={RETURN} />
						</div>
					</Step>
					<Step line={t("msIdLine")} title={<span id={label}>{t("msId")}</span>}>
						<Input
							aria-labelledby={label}
							autoComplete="off"
							onChange={(event) => setId(event.currentTarget.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") go();
							}}
							placeholder={t("msIdLabel")}
							value={id}
						/>
						<ErrorLine text={wrong ? t("notAnAppId") : undefined} />
					</Step>
				</StepList>
				<p className="text-pretty text-muted-foreground">{t("msPrivate")}</p>
				<div className="flex justify-end gap-2">
					<Button onClick={onClose} variant="ghost">
						{t("cancel")}
					</Button>
					<Button disabled={typeof client === "string"} onClick={go}>
						{t("toProvider", "Microsoft")}
					</Button>
				</div>
			</div>
		</Sheet>
	);
}
