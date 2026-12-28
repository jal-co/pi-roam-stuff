// What stands in place of the items while 1Password can't be read: what is missing, and the way to fix it.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import type { PageState, Trouble } from "./contract.ts";
import { KeyRoundIcon } from "./drawn/icons.js";
import { Button, Empty, ErrorLine, Field, Input, Spinner } from "./primitives.web.ts";
import { messages } from "./messages.ts";

const INSTALL = "https://developer.1password.com/docs/cli/get-started/";
const SERVICE_ACCOUNT = "https://developer.1password.com/docs/service-accounts/get-started/";

export function CantRead({
	trouble,
	pending,
	retry,
	signIn,
}: {
	readonly trouble: Trouble;
	readonly pending: boolean;
	readonly retry: () => void;
	readonly signIn: (token: string) => Promise<PageState | undefined>;
}) {
	const { t } = useMessages(messages);
	const id = useId();
	const [token, setToken] = useState("");
	const [refused, setRefused] = useState<string>();
	const link = "underline underline-offset-3 hover:text-foreground";
	const submit = async () => {
		setRefused(undefined);
		const answer = await signIn(token);
		if (answer === undefined) return;
		if (answer.trouble === null) setToken("");
		else setRefused(t(answer.trouble === "signedOut" ? "badToken" : answer.trouble));
	};
	return (
		<Empty.Root data-secrets-trouble={trouble}>
				<Empty.Media>
					<KeyRoundIcon />
				</Empty.Media>
				<Empty.Title>{t(trouble)}</Empty.Title>
				{trouble === "noOp" ? (
					<Empty.Description>
						{t("noOpHint")}{" "}
						<a className={link} href={INSTALL} rel="noreferrer" target="_blank">
							{t("install")}
						</a>
					</Empty.Description>
				) : trouble === "signedOut" ? (
					<Empty.Description>
						<a className={link} href={SERVICE_ACCOUNT} rel="noreferrer" target="_blank">
							{t("makeAccount")}
						</a>{" "}
						{t("signedOutHint")}
					</Empty.Description>
				) : null}
			
			{trouble === "signedOut" ? (
				<form
					className="flex w-full max-w-sm flex-col gap-3 text-left"
					onSubmit={(event) => {
						event.preventDefault();
						if (token.trim() !== "" && !pending) void submit();
					}}
				>
					<Field.Root invalid={refused !== undefined}>
						<Field.Label htmlFor={id}>{t("token")}</Field.Label>
						<Input
							aria-invalid={refused !== undefined || undefined}
							autoComplete="off"
							id={id}
							onChange={(event) => setToken(event.currentTarget.value)}
							placeholder="ops_…"
							spellCheck={false}
							type="password"
							value={token}
						/>
						<ErrorLine text={refused} />
					</Field.Root>
					<Button className="self-end" disabled={pending || token.trim() === ""} type="submit">
						{pending ? <Spinner /> : null}
						{t("signIn")}
					</Button>
				</form>
			) : (
				<Button disabled={pending} onClick={retry} size="small" variant="outline">
					{t("retry")}
				</Button>
			)}
		</Empty.Root>
	);
}
