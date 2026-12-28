// The two threshold fields. Each writes its own value on blur, so another person's edit to the other field is kept.
import {
	type Access,
	type ThingSettingsProps,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import type { CompactionSettingsKind } from "./contract.ts";
import { ErrorLine, Field, Input } from "./primitives.web.ts";
import { messages } from "./messages.ts";

/** What the part reads: its registration's `read` (`web.tsx`). */
export const SETTINGS_READ = ["backgroundKiB", "blockingKiB"] as const;

type Threshold = "backgroundKiB" | "blockingKiB";
type Edit = Access<typeof CompactionSettingsKind.contract, "edit"> | undefined;

/** The install-wide thresholds, editable where Edit is granted and read-only elsewhere. */
export function CompactionSettingsForm({
	held,
	readOnly,
}: ThingSettingsProps<typeof CompactionSettingsKind, typeof SETTINGS_READ>) {
	const { backgroundKiB, blockingKiB } = held.data;
	const edit = readOnly ? undefined : held.can.edit;
	const background = useAction(held);
	const blocking = useAction(held);
	const { t } = useMessages(messages);
	return (
		<div data-compaction-settings="" data-ui="autocompact">
			<Field.Group className="max-w-md font-sans">
			<Field.Description>{t("settingsNote")}</Field.Description>
			<ThresholdField
				field="backgroundKiB"
				label={t("backgroundLabel")}
				help={t("backgroundHelp")}
				value={backgroundKiB}
				edit={edit}
				action={background}
			/>
			<ThresholdField
				field="blockingKiB"
				label={t("blockingLabel")}
				help={t("blockingHelp")}
				value={blockingKiB}
				edit={edit}
				action={blocking}
			/>
			</Field.Group>
		</div>
	);
}

/** One numeric KiB field, written on blur with the same draft rules as the tally goal example. */
function ThresholdField({
	field,
	label,
	help,
	value,
	edit,
	action,
}: {
	readonly field: Threshold;
	readonly label: string;
	readonly help: string;
	readonly value: number;
	readonly edit: Edit;
	readonly action: ReturnType<typeof useAction>;
}) {
	const { t } = useMessages(messages);
	const id = useId();
	const [draft, setDraft] = useState<string>();
	const save = async () => {
		if (edit === undefined || draft === undefined) return;
		if (draft === String(value) && !action.pending) return setDraft(undefined);
		const sent = draft;
		const change = field === "backgroundKiB" ? { backgroundKiB: Number(sent) } : { blockingKiB: Number(sent) };
		const result = await action.overlap((ctx) => edit.configure(change, ctx));
		if (result.kind === "done") setDraft((now) => (now === sent ? undefined : now));
	};
	return (
		<Field.Root invalid={action.error !== undefined}>
			<Field.Label htmlFor={id}>{label}</Field.Label>
			{edit === undefined ? (
				<p className="text-sm tabular-nums" id={id}>{t("thresholdValue", value)}</p>
			) : (
				<Input
					aria-invalid={action.error !== undefined}
					className="max-w-40 tabular-nums"
					data-threshold={field}
					id={id}
					inputMode="numeric"
					onBlur={save}
					onChange={(event) => setDraft(event.currentTarget.value)}
					value={draft ?? String(value)}
				/>
			)}
			<Field.Description>{help}</Field.Description>
			<ErrorLine text={action.error} />
		</Field.Root>
	);
}
