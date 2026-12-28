import { type ComponentProps, type ComponentType, createElement, type ReactElement } from "react";
import type { PartProps } from "./primitives.web.ts";
import { Slot } from "./radix.js";

/** `Part`, with the name its styles find it by. */
export function named<Props extends object>(name: string, Part: ComponentType<Props>) {
	return (props: Props): ReactElement => <Part {...props} data-primitive={name} />;
}

type Tag = "button" | "div" | "fieldset" | "kbd" | "legend" | "li" | "ol" | "p" | "span" | "ul";

/** An element with its name, or its one child with it. `fixed` is what it has unless it is given another. */
export function box<Element extends Tag>(name: string, tag: Element, fixed?: ComponentProps<Element>) {
	return ({ asChild = false, ...props }: PartProps<Element>): ReactElement =>
		createElement(asChild ? Slot.Root : tag, { ...fixed, ...props, "data-primitive": name });
}
