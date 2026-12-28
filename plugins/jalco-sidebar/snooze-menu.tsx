// The snooze times under a row's clock button, the longer lists as submenus.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { ClockIcon } from "./drawn/icons.js";
import { Button, Menu } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import type { Time } from "./presets.ts";
import { type Choice, useSnoozeChoices } from "./snooze-choices.ts";
import { Tip } from "./tip.tsx";

type Choose = { readonly choose: (time: Time) => void };

export function SnoozeMenu({
	name,
	busy,
	choose,
	custom,
}: Choose & {
	readonly name: string;
	readonly busy: boolean;
	/** Asks for a time of the person's own. */
	readonly custom: () => void;
}) {
	const { t } = useMessages(messages);
	return (
		<Menu.Root modal={false}>
			<Tip label={t("snoozeIt")}>
				<Menu.Trigger asChild>
					<Button aria-label={t("snoozeNow", name)} disabled={busy} iconOnly size="tiny" variant="ghost">
						<ClockIcon />
					</Button>
				</Menu.Trigger>
			</Tip>
			<Menu.Content data-ui="threads" align="end" className="w-56" data-threads-presets="">
				<TopChoices choose={choose} custom={custom} />
			</Menu.Content>
		</Menu.Root>
	);
}

/** Mounted with the menu, so its times are as of its opening. */
function TopChoices({ choose, custom }: Choose & { readonly custom: () => void }) {
	const { t } = useMessages(messages);
	const { quick, drill } = useSnoozeChoices();
	return (
		<>
			<Choices choices={quick} choose={choose} />
			<Menu.Separator />
			<Choices choices={drill} choose={choose} />
			<Menu.Separator />
			<Menu.Item onSelect={custom}>{t("custom")}</Menu.Item>
		</>
	);
}

function Choices({ choices, choose }: Choose & { readonly choices: readonly Choice[] }) {
	return choices.map((choice) =>
		"choices" in choice ? (
			<Menu.Sub key={choice.label}>
				<Menu.SubTrigger>{choice.label}</Menu.SubTrigger>
				<>
					<Menu.SubContent data-ui="threads" className="max-h-80 overflow-y-auto" data-threads-submenu={choice.label}>
						<Choices choices={choice.choices} choose={choose} />
					</Menu.SubContent>
				</>
			</Menu.Sub>
		) : (
			<Menu.Item key={choice.label} onSelect={() => choose(choice.time)}>
				{choice.label}
				{choice.detail === undefined ? null : (
					<Menu.Shortcut className="tracking-normal">{choice.detail}</Menu.Shortcut>
				)}
			</Menu.Item>
		),
	);
}
