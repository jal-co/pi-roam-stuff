import type { ComponentType, ReactElement } from "react";
import { Slot } from "./radix.js";

/** `Part`, with the name its styles find it by. */
export function named<Props extends object>(name: string, Part: ComponentType<Props>) {
	return (props: Props): ReactElement => <Part {...props} data-primitive={name} />;
}

/** A part that only holds others. */
export function Box({ asChild = false, ...props }: React.ComponentProps<"div"> & { readonly asChild?: boolean }) {
	return asChild ? <Slot.Root {...props} /> : <div {...props} />;
}
