// What stands in place of the items while 1Password can't be read: what is missing, and the way to fix it.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import type { PageState, Trouble } from "./contract.ts";
import { Button, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, ErrorLine, Field, FieldLabel, Input, KeyRoundIcon, Spinner } from "./kit/kit.js";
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
		<Empty data-secrets-trouble={trouble}>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<KeyRoundIcon />
				</EmptyMedia>
				<EmptyTitle>{t(trouble)}</EmptyTitle>
				{trouble === "noOp" ? (
					<EmptyDescription>
						{t("noOpHint")}{" "}
						<a className={link} href={INSTALL} rel="noreferrer" target="_blank">
							{t("install")}
						</a>
					</EmptyDescription>
				) : trouble === "signedOut" ? (
					<EmptyDescription>
						<a className={link} href={SERVICE_ACCOUNT} rel="noreferrer" target="_blank">
							{t("makeAccount")}
						</a>{" "}
						{t("signedOutHint")}
					</EmptyDescription>
				) : null}
			</EmptyHeader>
			{trouble === "signedOut" ? (
				<form
					className="flex w-full max-w-sm flex-col gap-3 text-left"
					onSubmit={(event) => {
						event.preventDefault();
						if (token.trim() !== "" && !pending) void submit();
					}}
				>
					<Field data-invalid={refused !== undefined || undefined}>
						<FieldLabel htmlFor={id}>{t("token")}</FieldLabel>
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
					</Field>
					<Button className="self-end" disabled={pending || token.trim() === ""} type="submit">
						{pending ? <Spinner data-icon="inline-start" /> : null}
						{t("signIn")}
					</Button>
				</form>
			) : (
				<Button disabled={pending} onClick={retry} size="sm" variant="outline">
					{t("retry")}
				</Button>
			)}
		</Empty>
	);
}
