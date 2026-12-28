import { ChevronDownIcon } from "./kit/kit.js";
import { Button, Menu } from "./primitives.web.ts";

/** One choice out of a list, behind the choice made. */
export function Picker({
	label,
	options,
	value,
	disabled,
	onPick,
}: {
	readonly label: string;
	readonly options: readonly { readonly value: string; readonly label: string }[];
	readonly value: string;
	readonly disabled?: boolean;
	readonly onPick: (value: string) => void;
}) {
	const chosen = options.find((option) => option.value === value)?.label ?? "";
	return (
		<Menu.Root>
			<Menu.Trigger asChild>
				<Button
					aria-label={`${label}: ${chosen}`}
					className="w-full justify-between font-normal"
					disabled={disabled}
					variant="outline"
				>
					<span className="truncate">{chosen}</span>
					<ChevronDownIcon className="text-muted-foreground" />
				</Button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content align="start" collisionPadding={8} sideOffset={4}>
					<Menu.RadioGroup onValueChange={onPick} value={value}>
						{options.map((option) => (
							<Menu.RadioItem key={option.value} value={option.value}>
								{option.label}
								<Menu.ItemIndicator />
							</Menu.RadioItem>
						))}
					</Menu.RadioGroup>
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}
