// The command a person is asked about, whole, and the two answers. While it is open it stands above the composer.
import type { Static } from "@earendil-works/pi-roam/v1";
import { type RequestFormProps, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { RunCommand } from "./contract.ts";
import { Button, ErrorLine, Request, Spinner } from "./primitives.web.ts";
import { messages } from "./messages.ts";

type Props = RequestFormProps<Static<typeof RunCommand.input>, Static<typeof RunCommand.answer>>;

export function RunForm({ input, canAnswer, refreshing, pending, failed, answer }: Props) {
	const { t } = useMessages(messages);
	if (!canAnswer && !refreshing) return null;
	const disabled = pending || refreshing;
	return (
		<div data-ask-dock="" data-ui="guardrails" style={{ display: "contents" }}>
			<Request.Body>
				<ErrorLine text={failed ? t("failed") : undefined} />
				<div className="flex min-w-0 flex-col gap-1.5">
					<Request.Quote aria-label={t("command")} code>
						{input.command}
					</Request.Quote>
					{input.folder ? <p className="text-xs text-muted-foreground wrap-anywhere">{t("inFolder", input.folder)}</p> : null}
				</div>
				<Request.Footer>
					<Button disabled={disabled} onClick={() => void answer({ allow: false })} variant="outline">
						{t("dont")}
					</Button>
					<Button disabled={disabled} onClick={() => void answer({ allow: true })}>
						{pending ? <Spinner /> : null}
						{t("run")}
					</Button>
				</Request.Footer>
			</Request.Body>
		</div>
	);
}
