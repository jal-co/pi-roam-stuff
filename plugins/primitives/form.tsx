import { type ComponentProps, createContext, use, useCallback, useEffect, useId, useMemo, useState } from "react";
import { Check, Down } from "./icons.tsx";
import { MenuContent, MenuRadioItem, MenuRoot } from "./menu.tsx";
import type {
	ButtonProps,
	CheckProps,
	FieldProps,
	InputGroup,
	PartProps,
	Radio,
	SelectProps,
} from "./primitives.web.ts";
import { Checkbox, DropdownMenu, RadioGroup, Slot, Switch } from "./radix.js";

export function ButtonPart({
	variant = "primary",
	size = "medium",
	iconOnly = false,
	asChild = false,
	type = "button",
	...props
}: ButtonProps) {
	const shared = {
		...props,
		"data-icon-only": iconOnly ? "" : undefined,
		"data-primitive": "button",
		"data-size": size,
		"data-variant": variant,
	};
	return asChild ? <Slot.Root {...shared} /> : <button {...shared} type={type} />;
}

type FieldWords = {
	readonly id: string;
	readonly invalid: boolean;
	readonly said: readonly string[];
	readonly say: (id: string) => () => void;
};
const InField = createContext<FieldWords | undefined>(undefined);

export function FieldRoot({ orientation = "vertical", invalid = false, asChild = false, ...props }: FieldProps) {
	const id = useId();
	const [said, setSaid] = useState<readonly string[]>([]);
	const say = useCallback((own: string) => {
		setSaid((now) => [...now, own]);
		return () => setSaid((now) => now.filter((each) => each !== own));
	}, []);
	const words = useMemo<FieldWords>(() => ({ id, invalid, said, say }), [id, invalid, said, say]);
	const Element = asChild ? Slot.Root : "div";
	return (
		<InField value={words}>
			<Element
				role="group"
				{...props}
				data-invalid={invalid ? "" : undefined}
				data-orientation={orientation}
				data-primitive="field"
			/>
		</InField>
	);
}

export function FieldLabel({ asChild = false, ...props }: PartProps<"label">) {
	const field = use(InField);
	const Element = asChild ? Slot.Root : "label";
	return <Element htmlFor={field?.id} id={field && `${field.id}-label`} {...props} data-primitive="field-label" />;
}

/** Words the field's control is described by, while they are there. */
function useSaid(given: string | undefined): string {
	const own = useId();
	const id = given ?? own;
	const say = use(InField)?.say;
	useEffect(() => say?.(id), [say, id]);
	return id;
}

export function FieldDescription({ asChild = false, id, ...props }: PartProps<"p">) {
	const Element = asChild ? Slot.Root : "p";
	return <Element {...props} data-primitive="field-description" id={useSaid(id)} />;
}

export function FieldError({ children, ...props }: PartProps<"p">) {
	return children ? <Wrong {...props}>{children}</Wrong> : null;
}

function Wrong({ asChild = false, id, ...props }: PartProps<"p">) {
	const Element = asChild ? Slot.Root : "p";
	return <Element role="alert" {...props} data-primitive="field-error" id={useSaid(id)} />;
}

type Control = Pick<ComponentProps<"input">, "id" | "aria-describedby" | "aria-invalid">;

/** What a control says of itself in a `Field`: what it is given itself goes first. */
function useControl(given: Control): Control {
	const field = use(InField);
	return {
		id: given.id ?? field?.id,
		"aria-describedby": given["aria-describedby"] ?? (field?.said.join(" ") || undefined),
		"aria-invalid": given["aria-invalid"] ?? (field?.invalid || undefined),
	};
}

export function InputPart(props: ComponentProps<"input">) {
	return <input {...props} {...useControl(props)} data-primitive="input" />;
}

export function TextareaPart(props: ComponentProps<"textarea">) {
	return <textarea {...props} {...useControl(props)} data-primitive="textarea" />;
}

export function InputGroupAddon({
	align = "start",
	asChild = false,
	...props
}: ComponentProps<typeof InputGroup.Addon>) {
	const Element = asChild ? Slot.Root : "div";
	return <Element {...props} data-align={align} data-primitive="input-group-addon" />;
}

export function CheckboxPart({ onCheckedChange, ...props }: CheckProps) {
	return (
		<Checkbox.Root
			{...props}
			{...useControl(props)}
			data-primitive="checkbox"
			onCheckedChange={(next) => onCheckedChange(next === true)}
		>
			<Checkbox.Indicator data-primitive="checkbox-indicator">
				<Check />
			</Checkbox.Indicator>
		</Checkbox.Root>
	);
}

export function SwitchPart({ size = "medium", ...props }: CheckProps & { readonly size?: "small" | "medium" }) {
	return (
		<Switch.Root {...props} {...useControl(props)} data-primitive="switch" data-size={size}>
			<Switch.Thumb data-primitive="switch-thumb" />
		</Switch.Root>
	);
}

export function RadioGroupPart(props: ComponentProps<typeof Radio.Group>) {
	const field = use(InField);
	const { "aria-describedby": describedBy, "aria-invalid": invalid } = useControl(props);
	return (
		<InField value={undefined}>
			<RadioGroup.Root
				aria-labelledby={props["aria-label"] === undefined && field ? `${field.id}-label` : undefined}
				{...props}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				data-primitive="radio-group"
			/>
		</InField>
	);
}

/** Each item has a `Field` of its own for its label: the one around the group names the group. */
export function RadioItem(props: ComponentProps<typeof Radio.Item>) {
	return (
		<RadioGroup.Item {...props} {...useControl(props)} data-primitive="radio">
			<RadioGroup.Indicator data-primitive="radio-indicator" />
		</RadioGroup.Item>
	);
}

export function SelectPart({ label, value, onValueChange, options, placeholder = "", ...props }: SelectProps) {
	const field = use(InField);
	const control = useControl(props);
	const chosen = options.find((option) => option.value === value)?.label;
	const own = useId();
	const shown = `${control.id ?? own}-value`;
	return (
		<MenuRoot>
			<DropdownMenu.Trigger
				type="button"
				// Both what is chosen here and the choice made: the button's words are only the second.
				aria-label={label && `${label}: ${chosen ?? placeholder}`}
				aria-labelledby={!label && field ? `${field.id}-label ${shown}` : undefined}
				{...props}
				{...control}
				data-placeholder={chosen === undefined ? "" : undefined}
				data-primitive="select"
			>
				<span data-primitive="select-value" id={shown}>
					{chosen ?? placeholder}
				</span>
				<span data-primitive="select-icon">
					<Down />
				</span>
			</DropdownMenu.Trigger>
			<MenuContent align="start">
				<DropdownMenu.RadioGroup onValueChange={onValueChange} value={value}>
					{options.map((option) => (
						<MenuRadioItem disabled={option.disabled} key={option.value} value={option.value}>
							{option.label}
						</MenuRadioItem>
					))}
				</DropdownMenu.RadioGroup>
			</MenuContent>
		</MenuRoot>
	);
}
