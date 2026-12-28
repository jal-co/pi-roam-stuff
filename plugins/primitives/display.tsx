import type { ComponentProps } from "react";
import { Check, Glass } from "./icons.tsx";
import type * as parts from "./primitives.web.ts";
import { Command, Progress, Slot } from "./radix.js";

export function BadgePart({
	tone = "neutral",
	variant = "fill",
	asChild = false,
	...props
}: ComponentProps<typeof parts.Badge>) {
	const Element = asChild ? Slot.Root : "span";
	return <Element {...props} data-primitive="badge" data-tone={tone} data-variant={variant} />;
}

export function AlertRoot({ tone = "neutral", asChild = false, ...props }: ComponentProps<typeof parts.Alert.Root>) {
	const Element = asChild ? Slot.Root : "div";
	return <Element role={tone === "danger" ? "alert" : "status"} {...props} data-primitive="alert" data-tone={tone} />;
}

export function ErrorLinePart({ text }: { readonly text: string | undefined }) {
	return text ? (
		<AlertRoot tone="danger">
			<div data-primitive="alert-description">{text}</div>
		</AlertRoot>
	) : null;
}

export function ItemRoot({
	variant = "plain",
	size = "medium",
	asChild = false,
	...props
}: ComponentProps<typeof parts.Item.Root>) {
	const Element = asChild ? Slot.Root : "div";
	return <Element {...props} data-primitive="item" data-size={size} data-variant={variant} />;
}

export function RailRow({
	active = false,
	size = "medium",
	asChild = false,
	...props
}: ComponentProps<typeof parts.Rail.Row>) {
	const shared = { ...props, "data-active": active ? "" : undefined, "data-primitive": "rail-row", "data-size": size };
	return asChild ? <Slot.Root {...shared} /> : <button type="button" {...shared} />;
}

export function LoadingPart({ children, ...props }: ComponentProps<typeof parts.Loading>) {
	return (
		<p role="status" {...props} data-primitive="loading">
			<SpinnerPart aria-hidden="true" />
			{children}
		</p>
	);
}

export function SpinnerPart(props: ComponentProps<"svg">) {
	const hidden = props["aria-hidden"] !== undefined || props["aria-label"] === undefined;
	return (
		<svg
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeWidth="2"
			viewBox="0 0 24 24"
			aria-hidden={hidden || undefined}
			role={hidden ? undefined : "status"}
			{...props}
			data-primitive="spinner"
		>
			<path d="M21 12a9 9 0 1 1-6.219-8.56" />
		</svg>
	);
}

export function ProgressPart({ value, tone = "neutral", ...props }: ComponentProps<typeof parts.Progress>) {
	const done = Math.min(100, Math.max(0, value));
	return (
		<Progress.Root {...props} data-primitive="progress" data-tone={tone} value={done}>
			<Progress.Indicator data-primitive="progress-indicator" style={{ inlineSize: `${done}%` }} />
		</Progress.Root>
	);
}

export function SeparatorPart({ orientation = "horizontal", ...props }: ComponentProps<typeof parts.Separator>) {
	return <div aria-hidden="true" {...props} data-orientation={orientation} data-primitive="separator" />;
}

export function CommandInput(props: ComponentProps<typeof parts.Command.Input>) {
	return (
		<div data-primitive="command-search">
			<Glass />
			<Command.Input {...props} data-primitive="command-input" />
		</div>
	);
}

export function CommandItem({ checked = false, children, ...props }: ComponentProps<typeof parts.Command.Item>) {
	return (
		<Command.Item {...props} data-checked={checked ? "" : undefined} data-primitive="command-item">
			{children}
			{checked ? (
				<span data-primitive="command-item-indicator">
					<Check />
				</span>
			) : null}
		</Command.Item>
	);
}
