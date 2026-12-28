import type { ButtonProps } from "./primitives.web.ts";
import { Slot } from "./radix.js";

export function Button({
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
