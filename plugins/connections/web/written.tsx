// The connectors an agent wrote and this person added, and for Pi's Admins the switch that lets agents suggest any.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld, useMessages, useWatch } from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import type { PackService } from "../added.ts";
import type { WrittenConnector } from "../connector.ts";
import { Mine, type PersonalId, PersonalKind } from "../contract.ts";
import { messages } from "../messages.ts";
import { visible } from "../pack.ts";
import { Alert, Button, ErrorLine, Item, Switch as OnOff } from "../primitives.web.ts";
import { Confirm, Sheet, Tile } from "./parts.tsx";
import { ReviewShown } from "./review.tsx";
import { useConnectionsPage } from "./route.ts";

export function WrittenConnectors({ services }: { readonly services: readonly PackService[] }) {
	const mine = useHeld(Mine, {}, ["written"]);
	const { t } = useMessages(messages);
	if (mine.kind !== "ready" || mine.held.data.written.length === 0) return null;
	const { written } = mine.held.data;
	return (
		<section aria-label={t("writtenTitle")} className="flex flex-col gap-1">
			<h2 className="px-2 text-xs text-muted-foreground">{t("writtenTitle")}</h2>
			<ul className="flex flex-col gap-0.5">
				{written.map((one) => (
					<Row
						key={one.name}
						one={one}
						remove={mine.held.plain}
						service={services.find(({ pack }) => pack === one.name)}
					/>
				))}
			</ul>
		</section>
	);
}

function Row({
	one: { files, name, review, used },
	remove,
	service,
}: {
	readonly one: WrittenConnector;
	readonly remove: { removeConnector(args: { name: string }, ctx: never): Promise<unknown> };
	readonly service: PackService | undefined;
}) {
	const { t } = useMessages(messages);
	const to = useConnectionsPage();
	const [open, setOpen] = useState<"see" | "remove">();
	const title = visible(review.title);
	return (
		<li>
			<Item.Root asChild size="small">
				<button
					aria-label={`${t("writtenSee")}: ${title}`}
					className="pointer-coarse:min-h-11"
					onClick={() => setOpen("see")}
					type="button"
				>
					<Item.Media>
						<Tile name={title} service="" url={review.server ? `https://${review.server}` : ""} />
					</Item.Media>
					<Item.Content className="text-start">
						<Item.Title className="truncate">{title}</Item.Title>
						<Item.Description className="truncate">{review.server || t("ownAddressLine")}</Item.Description>
					</Item.Content>
				</button>
			</Item.Root>
			{open === "see" ? (
				<Sheet line={t("fromAgent")} onClose={() => setOpen(undefined)} title={title}>
					<div className="flex flex-col gap-4">
						<ReviewShown files={files} review={review} />
						{used ? (
							<p className="text-muted-foreground">{t("writtenUsed")}</p>
						) : (
							<div className="flex justify-end gap-2">
								<Button onClick={() => setOpen("remove")} variant="ghost">
									{t("writtenRemove")}
								</Button>
								{service ? (
									<Button asChild>
										<a href={to?.href({ kind: "start", name: service.pack })}>{t("connect")}</a>
									</Button>
								) : null}
							</div>
						)}
					</div>
				</Sheet>
			) : null}
			{open === "remove" ? (
				<Confirm
					act={t("writtenRemove")}
					onClose={() => setOpen(undefined)}
					onConfirm={(ctx) => remove.removeConnector({ name }, ctx as never)}
					text={t("writtenRemoveText")}
					title={t("removeTitle", title)}
				/>
			) : null}
		</li>
	);
}

/** Whether agents may suggest any. Nothing for whoever isn't an Admin of Pi. */
export function SuggestSwitch() {
	const mine = useHeld(Mine, {}, ["thing"]);
	const thing = mine.kind === "ready" ? mine.held.data.thing : "";
	return thing ? <Suggesting thing={thing} /> : null;
}

/** Says that agents may not suggest any, with the switch for an Admin and whom to ask for everyone else. */
export function SuggestingOff() {
	const mine = useHeld(Mine, {}, ["thing"]);
	const thing = mine.kind === "ready" ? mine.held.data.thing : "";
	return thing ? <Off thing={thing} /> : null;
}

function Off({ thing }: { readonly thing: PersonalId }) {
	const { t } = useMessages(messages);
	const hold = useHeld(PersonalKind.contract, { workspace: PI_WORKSPACE, thing }, []);
	if (hold.kind === "loading") return null;
	const admin = hold.kind === "ready" && hold.held.can.manage !== undefined;
	return (
		<div className="flex flex-col gap-4">
			<Alert.Root tone="warning">
				<Alert.Title>{t("ownAgentOff")}</Alert.Title>
				<Alert.Description>{t(admin ? "ownAgentOffAdmin" : "ownAgentOffAsk")}</Alert.Description>
			</Alert.Root>
			{admin ? <Suggesting thing={thing} /> : null}
		</div>
	);
}

function Suggesting({ thing }: { readonly thing: PersonalId }) {
	const { t } = useMessages(messages);
	const id = useId();
	const hold = useHeld(PersonalKind.contract, { workspace: PI_WORKSPACE, thing }, []);
	const manage = hold.kind === "ready" ? hold.held.can.manage : undefined;
	const on = useWatch(manage?.suggesting);
	const action = useAction(manage);
	if (!manage || on === undefined) return null;
	return (
		<Item.Root asChild variant="outline">
			<label htmlFor={id}>
				<Item.Content>
					<Item.Title>{t("suggestTitle")}</Item.Title>
					<Item.Description>{t("suggestLine")}</Item.Description>
					<ErrorLine text={action.error} />
				</Item.Content>
				<Item.Actions>
					<OnOff
						checked={on}
						disabled={action.pending}
						id={id}
						onCheckedChange={(next) => void action.run((ctx) => manage.setSuggesting({ on: next }, ctx))}
					/>
				</Item.Actions>
			</label>
		</Item.Root>
	);
}
