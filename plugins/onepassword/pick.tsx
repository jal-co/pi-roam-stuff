// The picker other plugins' forms place (`PickSecret`): an item, then its field when it has several secrets.
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { FieldRow, ItemRow, PageItem } from "./contract.ts";
import { detailsOf, keyOf } from "./groups.ts";
import {
	Button,
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	ErrorLine,
	KeyRoundIcon,
	Loading,
	Modal,
} from "./kit/kit.js";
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
		<div data-ui="kit" style={{ display: "contents" }}>
			<Button className="w-full min-w-0 justify-start font-normal" disabled={disabled} id={id} onClick={() => setOpen(true)} type="button" variant="outline">
				<KeyRoundIcon data-icon="inline-start" />
				<span className="truncate">{chosen?.title ?? (value === "" ? t("choose") : value)}</span>
			</Button>
			{open ? (
				<Modal onClose={() => setOpen(false)}>
					<DialogContent className="gap-0 overflow-hidden p-0 font-sans sm:max-w-md">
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
					</DialogContent>
				</Modal>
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
			<DialogHeader className="p-4 pb-2">
				<DialogTitle className="truncate pr-8">{several?.row.title ?? t("choose")}</DialogTitle>
				<DialogDescription className="sr-only">{t(several === undefined ? "search" : "field")}</DialogDescription>
			</DialogHeader>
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
					<Button className="self-start text-muted-foreground" onClick={() => setSeveral(undefined)} size="sm" variant="ghost">
						{t("back")}
					</Button>
				</div>
			) : items === undefined ? (
				error === undefined ? <Loading className="p-4">{t("loading")}</Loading> : <div className="h-4" />
			) : (
				<Command>
					<CommandInput placeholder={t("search")} />
					<CommandList>
						<CommandEmpty>{t("nothing")}</CommandEmpty>
						<CommandGroup>
							{items.map((row) => (
								<CommandItem disabled={read.pending} key={keyOf(row)} keywords={[row.title, row.vaultName]} onSelect={() => void choose(row)} value={`${row.title} ${row.item}`}>
									<span className="truncate">{row.title}</span>
									<span className="ms-auto shrink-0 text-xs text-muted-foreground empty:hidden">{details.get(keyOf(row))}</span>
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			)}
		</>
	);
}
