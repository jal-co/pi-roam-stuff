import type { ComponentProps } from "react";
import { SpinnerPart } from "./display.tsx";
import { Check, Here, Waits } from "./icons.tsx";
import type * as parts from "./primitives.web.ts";
import { Slot } from "./radix.js";

export function CardRoot({
	variant = "fill",
	size = "medium",
	flush = false,
	asChild = false,
	...props
}: ComponentProps<typeof parts.Card.Root>) {
	const Element = asChild ? Slot.Root : "div";
	return (
		<Element
			{...props}
			data-flush={flush ? "" : undefined}
			data-primitive="card"
			data-size={size}
			data-variant={variant}
		/>
	);
}

export function RequestRoot({ docked = false, children, ...props }: ComponentProps<typeof parts.Request.Root>) {
	return (
		<div {...props} data-docked={docked ? "" : undefined} data-primitive="request">
			{docked ? <div data-primitive="request-scroll">{children}</div> : children}
		</div>
	);
}

export function RequestTitle({
	size = "medium",
	asChild = false,
	...props
}: ComponentProps<typeof parts.Request.Title>) {
	const Element = asChild ? Slot.Root : "div";
	return <Element {...props} data-primitive="request-title" data-size={size} />;
}

export function RequestQuote({ code = false, asChild = false, ...props }: ComponentProps<typeof parts.Request.Quote>) {
	const Element = asChild ? Slot.Root : "pre";
	return (
		<Element role="region" tabIndex={0} {...props} data-code={code ? "" : undefined} data-primitive="request-quote" />
	);
}

export function StepMark({ state, busy = false, ...props }: ComponentProps<typeof parts.Steps.Mark>) {
	const current = busy ? <SpinnerPart /> : <Here />;
	return (
		<span aria-hidden="true" {...props} data-primitive="step-mark" data-state={state}>
			{state === "done" ? <Check /> : state === "waiting" ? <Waits /> : current}
		</span>
	);
}

export function StepRow({ state, busy = false, children, ...props }: ComponentProps<typeof parts.Steps.Step>) {
	return (
		<li aria-current={state === "current" ? "step" : undefined} {...props} data-primitive="step" data-state={state}>
			<StepMark busy={busy} state={state} />
			<div data-primitive="step-words">{children}</div>
		</li>
	);
}
