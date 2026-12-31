// The card an agent gets a person when it needs a service: connecting happens on the page of the connections, over the
// chat. Pi answers it by itself once the account is there. Nothing on it comes from the agent but which service it is.
import { type RequestFormProps, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { connectable, isOf, isSignedOut } from "../connectable.ts";
import { type Connection, Mine } from "../contract.ts";
import { CheckIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { visible } from "../pack.ts";
import { Button, ErrorLine, Loading, Request } from "../primitives.web.ts";
import type { ConnectAnswer, ConnectInput } from "../requests.ts";
import { Pending, Tile } from "./parts.tsx";
import { usePlaces } from "./places.ts";
import { useConnectionsPage } from "./route.ts";

type Props = RequestFormProps<ConnectInput, ConnectAnswer>;

export function ConnectDescription({ input: { account, service } }: Pick<Props, "input">) {
	const { t } = useMessages(messages);
	return t(account ? "connectAskAgain" : "connectAsk", visible(service));
}

export function ConnectForm(form: Props) {
	const { t } = useMessages(messages);
	const { canAnswer, input, status } = form;
	if (canAnswer) return <Asking {...form} />;
	// Nothing to press for whoever can't answer it: how it went, in a line.
	const name = visible(input.service);
	return (
		<span className="flex items-center gap-2 text-sm text-muted-foreground" data-ui="connections">
			{status === "resolved" ? <CheckIcon aria-hidden="true" className="size-4 text-success" /> : null}
			<span>
				{status === "open" ? t("connectWaits") : t(status === "resolved" ? "nowConnected" : "didntConnect", name)}
			</span>
		</span>
	);
}

function Asking({ answer, decline, failed, input, pending }: Props) {
	const { t } = useMessages(messages);
	const page = useConnectionsPage();
	const own = useHeld(Mine, {}, ["connections"]);
	const places = usePlaces();
	if (own.kind === "failed") return <ErrorLine text={own.error} />;
	if (own.kind !== "ready" || !places || !page)
		return (
			<div data-ui="connections">
				<Loading>{t("pageLoading")}</Loading>
			</div>
		);
	const { connections } = own.held.data;
	const wanted = connectable(input.service);
	const matches = (one: Connection) =>
		input.account === undefined ? wanted !== undefined && isOf(wanted, one) : one.account === input.account;
	const mine = connections.find((one) => matches(one) && one.status === "connected") ?? connections.find(matches);
	const place = mine ? undefined : places.find((one) => one.connections.some(matches));
	const there = mine ?? place?.connections.find(matches);

	const press = (label: string, onClick: () => void): ReactNode => (
		<Pending onClick={onClick} pending={pending}>
			{label}
		</Pending>
	);
	const step = (): { readonly line: string; readonly button?: ReactNode } => {
		if (there?.status === "connected")
			return { line: there.name, button: press(t("goOn"), () => void answer({ account: there.account })) };
		if (there && isSignedOut(there)) {
			const line = `${there.name || visible(input.service)}. ${t("connectAgainLine")}`;
			if (mine) {
				const { service } = mine;
				return { line, button: press(t("signInAgain"), () => page.open({ kind: "service", service })) };
			}
			if (!place?.thing || !place.mayShare) return { line: t("connectCant") };
			const { thing, workspace } = place;
			const { service } = there;
			const open = () => page.open({ kind: "service", service, shared: { workspace, thing } });
			return { line, button: press(t("signInAgain"), open) };
		}
		if (!wanted || input.account !== undefined) return { line: t("connectCant") };
		const { key, name } = wanted;
		return {
			line: t("connectAskLine"),
			button: press(t("connectName", name), () => page.open({ kind: "start", name: key })),
		};
	};
	const { button, line } = step();
	return (
		<div data-ui="connections">
			<Request.Body>
				<div className="flex items-center gap-3">
					<Tile
						name={visible(input.service)}
						service={there?.service ?? wanted?.service ?? ""}
						url={there?.added?.url ?? wanted?.url}
					/>
					<p className="min-w-0 text-pretty wrap-anywhere text-muted-foreground">{line}</p>
				</div>
				<ErrorLine text={failed ? t("answerFailed") : undefined} />
				<Request.Footer>
					<Button disabled={pending} onClick={() => void decline()} variant="outline">
						{t("notNow")}
					</Button>
					{button}
				</Request.Footer>
			</Request.Body>
		</div>
	);
}
