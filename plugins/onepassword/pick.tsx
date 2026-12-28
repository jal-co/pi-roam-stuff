// The picker other plugins' forms place (`PickSecret`): an item, then its field when it has several secrets.
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { FieldRow, ItemRow, PageItem } from "./contract.ts";
import { detailsOf, keyOf } from "./groups.ts";
import { KeyRoundIcon } from "./drawn/icons.js";
import { Button, Command, Dialog, ErrorLine, Loading } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import type { PickSecretProps } from "./pick-secret.ts";
import { useSecretsPage } from "./use-page.ts";

const referenceTo = ({ vault, item }: ItemRow, { id }: FieldRow) => `op://${vault}/${item}/${id}`;

/** The item `reference` is of, by its ids or, typed by hand, its names. */
export function itemIn(items: readonly ItemRow[], reference: string): ItemRow | undefined {
	const [vault, item] = reference.replace(/^op:\/\//, "").split("/");
	return items.find((each) => (each.vault === vault || each.vaultName === vault) && (each.item === item || each.title === item));
}

export function KitPickSecret({ value, onPick, id, disabled = false }: PickSecretProps) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState(false);
	const { page, state, error } = useSecretsPage(true);
	const chosen = value === "" ? undefined : itemIn(state?.items ?? [], value);
	return (
		<div data-ui="onepassword" style={{ display: "contents" }}>
			<Button className="w-full min-w-0 justify-start font-normal" disabled={disabled} id={id} onClick={() => setOpen(true)} type="button" variant="outline">
				<KeyRoundIcon />
				<span className="truncate">{chosen?.title ?? (value === "" ? t("choose") : value)}</span>
			</Button>
			{open ? (
				<Dialog.Root onClose={() => setOpen(false)}>
					<Dialog.Content data-ui="onepassword" className="font-sans sm:max-w-md" closeLabel="Close">
						<Choose
							error={error ?? (state === undefined || state.trouble === null ? undefined : t(state.trouble))}
							fieldsOf={async (row, ctx) => (page === undefined ? [] : page.fields({ vault: row.vault, item: row.item }, ctx))}
							items={state?.trouble === null ? state.items : undefined}
							page={page}
							pick={(reference) => {
								onPick(reference);
								setOpen(false);
							}}
						/>
					</Dialog.Content>
				</Dialog.Root>
			) : null}
		</div>
	);
}

function Choose({
	items,
	error,
	page,
	fieldsOf,
	pick,
}: {
	readonly items: readonly PageItem[] | undefined;
	readonly error: string | undefined;
	readonly page: ReturnType<typeof useSecretsPage>["page"];
	readonly fieldsOf: (row: ItemRow, ctx: Parameters<Parameters<ReturnType<typeof useAction>["run"]>[0]>[0]) => Promise<FieldRow[]>;
	readonly pick: (reference: string) => void;
}) {
	const { t } = useMessages(messages);
	const read = useAction(page);
	const [several, setSeveral] = useState<{ readonly row: ItemRow; readonly fields: readonly FieldRow[] }>();
	const details = detailsOf(items ?? []);
	const choose = async (row: ItemRow) => {
		const result = await read.run((ctx) => fieldsOf(row, ctx));
		if (result.kind !== "done") return;
		const secrets = result.value.filter(({ kind }) => kind === "secret");
		if (secrets.length === 1) pick(referenceTo(row, secrets[0]!));
		else setSeveral({ row, fields: secrets.length > 0 ? secrets : result.value });
	};
	return (
		<>
			<Dialog.Header className="p-4 pb-2">
				<Dialog.Title className="truncate pr-8">{several?.row.title ?? t("choose")}</Dialog.Title>
				<Dialog.Description className="sr-only">{t(several === undefined ? "search" : "field")}</Dialog.Description>
			</Dialog.Header>
			<div className="px-4 empty:hidden">
				<ErrorLine text={read.error ?? error} />
			</div>
			{several !== undefined ? (
				<div className="flex flex-col gap-1 p-2">
					{several.fields.length === 0 ? <p className="p-2 text-muted-foreground">{t("noFields")}</p> : null}
					{several.fields.map((field) => (
						<Button className="justify-start" key={field.id} onClick={() => pick(referenceTo(several.row, field))} variant="ghost">
							<span className="truncate">{field.label}</span>
						</Button>
					))}
					<Button className="self-start text-muted-foreground" onClick={() => setSeveral(undefined)} size="small" variant="ghost">
						{t("back")}
					</Button>
				</div>
			) : items === undefined ? (
				error === undefined ? <Loading className="p-4">{t("loading")}</Loading> : <div className="h-4" />
			) : (
				<Command.Root>
					<Command.Input placeholder={t("search")} />
					<Command.List>
						<Command.Empty>{t("nothing")}</Command.Empty>
						<Command.Group>
							{items.map((row) => (
								<Command.Item disabled={read.pending} key={keyOf(row)} keywords={[row.title, row.vaultName]} onSelect={() => void choose(row)} value={`${row.title} ${row.item}`}>
									<span className="truncate">{row.title}</span>
									<span className="ms-auto shrink-0 text-xs text-muted-foreground empty:hidden">{details.get(keyOf(row))}</span>
								</Command.Item>
							))}
						</Command.Group>
					</Command.List>
				</Command.Root>
			)}
		</>
	);
}
