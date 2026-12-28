// The row itself stays Pi Roam's (`ValueRow`): it draws some rows of the same lists itself, and all must line up. The part's
// control stands at its end.
import { QUERY_MAX } from "@earendil-works/pi-roam/v1";
import { useNarrowViewport, ValueRow } from "@earendil-works/pi-roam/v1/web";
import type {
	CheckRowProps,
	InputRowProps,
	PickRowProps,
	SearchFieldProps,
	SwitchRowProps,
} from "@earendil-works/pi-roam/v1/web/kit";
import { type ReactNode, useId, useRef } from "react";
import { ChevronDownIcon, ChevronRightIcon, SearchIcon, XIcon } from "./drawn/icons.js";
import { Button, Checkbox, ErrorLine, Input, InputGroup, Menu, Switch } from "./primitives.web.ts";

/** The layout classes reach what is in here, and the row's layout doesn't see it. */
function Kit({ children }: { readonly children: ReactNode }) {
	return (
		<span data-ui="controls" style={{ display: "contents" }}>
			{children}
		</span>
	);
}

/** Over the whole row, whose item is positioned: a press anywhere on it is the control's. */
const WHOLE_ROW = "after:absolute after:inset-0 after:content-['']";

/** A row's words as its control's label. */
function RowLabel({ id, off, children }: { readonly id: string; readonly off: boolean; readonly children: ReactNode }) {
	return (
		<Kit>
			<label className={off ? "opacity-50" : `cursor-pointer ${WHOLE_ROW}`} htmlFor={id} id={`${id}-label`}>
				{children}
			</label>
		</Kit>
	);
}

/** The line under a row's words, for its control to be described by. */
const describe = (id: string, description: ReactNode) =>
	description === undefined
		? {}
		: { description: <span id={`${id}-description`}>{description}</span>, by: `${id}-description` };

export function KitSwitchRow({ label, description, checked, onChange, disabled, more, href, Icon, data }: SwitchRowProps) {
	const id = useId();
	const { by, ...line } = describe(id, description);
	const control = (
		<Kit>
			<span className="relative z-1 flex items-center gap-2 p-1">
				<Switch
					aria-describedby={by}
					aria-labelledby={`${id}-label`}
					checked={checked}
					disabled={onChange === undefined || disabled === true}
					id={id}
					onCheckedChange={(on: boolean) => onChange?.(on)}
					{...data}
				/>
			</span>
			{href === undefined ? null : <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />}
		</Kit>
	);
	const words =
		href === undefined ? (
			<RowLabel id={id} off={onChange === undefined}>
				{label}
			</RowLabel>
		) : (
			// The row leads to what the switch is about; only the switch turns it.
			<Kit>
				<a className={WHOLE_ROW} href={href} id={`${id}-label`}>
					{label}
				</a>
			</Kit>
		);
	return <ValueRow {...line} {...(Icon && { Icon })} {...(more && { more })} control={control} label={words} />;
}

export function KitCheckRow({ label, description, checked, onChange, disabled, data }: CheckRowProps) {
	const id = useId();
	const { by, ...line } = describe(id, description);
	return (
		<ValueRow
			{...line}
			control={
				<Kit>
					<span className="relative z-1 flex p-1">
						<Checkbox
							aria-describedby={by}
							aria-labelledby={`${id}-label`}
							checked={checked}
							disabled={onChange === undefined || disabled === true}
							id={id}
							onCheckedChange={(on: boolean | "indeterminate") => onChange?.(on === true)}
							{...data}
						/>
					</span>
				</Kit>
			}
			label={
				<RowLabel id={id} off={onChange === undefined}>
					{label}
				</RowLabel>
			}
		/>
	);
}

export function KitPickRow<V extends string>({
	label,
	description,
	options,
	value,
	placeholder,
	onPick,
	data,
	pending,
}: PickRowProps<V>) {
	const id = useId();
	const shown = options.find((option) => option.value === value)?.label ?? placeholder ?? "";
	const { by, ...line } = describe(id, description);
	if (onPick === undefined) return <ValueRow {...line} {...(data && { data })} label={label} value={shown} />;
	const pick = (next: string) => {
		const option = options.find((each) => each.value === next);
		if (option !== undefined && option.value !== value) onPick(option.value);
	};
	return (
		<ValueRow
			{...line}
			control={
				<Kit>
					<Menu.Root>
						<Menu.Trigger asChild>
							<button
								aria-describedby={by}
								aria-labelledby={`${id}-label ${id}-value`}
								className={`flex min-w-0 items-center gap-1 text-sm text-muted-foreground outline-none after:rounded-md hover:text-foreground focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset disabled:opacity-50 ${WHOLE_ROW}`}
								disabled={pending}
								type="button"
								{...data}
							>
								<span className="truncate" id={`${id}-value`}>
									{shown}
								</span>
								<ChevronDownIcon className="size-4 shrink-0" />
							</button>
						</Menu.Trigger>
						<Menu.Content data-ui="controls" align="end" className="w-auto max-w-80 min-w-40">
							<Menu.RadioGroup onValueChange={pick} value={value}>
								{options.map((option) => (
									<Menu.RadioItem data-pick-option={option.value} key={option.value} value={option.value}>
										{option.label}
									</Menu.RadioItem>
								))}
							</Menu.RadioGroup>
						</Menu.Content>
					</Menu.Root>
				</Kit>
			}
			label={<span id={`${id}-label`}>{label}</span>}
		/>
	);
}

export function KitInputRow({
	label,
	description,
	value,
	onChange,
	onSubmit,
	placeholder,
	secret = false,
	autoFocus = false,
	end,
	data,
}: InputRowProps) {
	const id = useId();
	const { by, ...line } = describe(id, description);
	return (
		<ValueRow
			{...line}
			control={
				<>
					<Kit>
						{/* Room for the focus ring, which the row's end would cut off. */}
						<span className="min-w-0 max-w-72 flex-1 p-1">
							<Input
								aria-describedby={by}
								autoComplete="off"
								autoFocus={autoFocus}
								id={id}
								onChange={(event) => onChange(event.currentTarget.value)}
								onKeyDown={(event) => {
									if (event.key === "Enter" && !event.nativeEvent.isComposing) onSubmit?.();
								}}
								placeholder={placeholder}
								type={secret ? "password" :"text"}
								value={value}
								{...data}
							/>
						</span>
					</Kit>
					{end}
				</>
			}
			label={<label htmlFor={id}>{label}</label>}
		/>
	);
}

export function KitSearchField({ placeholder, value, onChange, autoFocus = true, clearLabel, data }: SearchFieldProps) {
	const narrow = useNarrowViewport();
	const input = useRef<HTMLInputElement>(null);
	const clearable = clearLabel !== undefined && value !== "";
	const clear = () => {
		onChange("");
		input.current?.focus();
	};
	return (
		<div data-ui="controls" style={{ alignSelf: "stretch" }}>
			<div className="p-1">
				<InputGroup.Root>
					<InputGroup.Addon>
						<SearchIcon />
					</InputGroup.Addon>
					<Input
						aria-label={placeholder}
						// A phone's keyboard would cover the list it searches.
						autoFocus={autoFocus && !narrow}
						maxLength={QUERY_MAX}
						onChange={(event) => onChange(event.currentTarget.value)}
						onKeyDown={(event) => {
							if (event.key !== "Escape" || !clearable || event.nativeEvent.isComposing) return;
							event.preventDefault();
							event.stopPropagation();
							clear();
						}}
						placeholder={placeholder}
						ref={input}
						value={value}
						{...data}
					/>
					{clearable ? (
						<InputGroup.Addon align="end">
							<Button variant="ghost" aria-label={clearLabel} onClick={clear} iconOnly size="tiny">
								<XIcon />
							</Button>
						</InputGroup.Addon>
					) : null}
				</InputGroup.Root>
			</div>
		</div>
	);
}

export function KitErrorLine({ text }: { readonly text?: string }) {
	return text === undefined ? null : (
		<div data-error-line="" data-ui="controls">
			<div className="py-1 select-text">
				<ErrorLine text={text} />
			</div>
		</div>
	);
}
