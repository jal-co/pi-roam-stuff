import { type ComponentProps, createContext, type ReactNode, use } from "react";
import { measures, usePagePopup } from "./popup.ts";
import type {
	HoverCard as HoverCardParts,
	PlacedProps,
	Popover as PopoverParts,
	PopupRootProps,
} from "./primitives.web.ts";
import { HoverCard, Popover, Tooltip } from "./radix.js";

export function PopoverRoot({ children, ...state }: PopupRootProps) {
	return <Popover.Root {...usePagePopup(state)}>{children}</Popover.Root>;
}

export function PopoverContent({
	style,
	sideOffset = 4,
	collisionPadding = 8,
	...props
}: ComponentProps<typeof PopoverParts.Content>) {
	return (
		<Popover.Portal>
			<Popover.Content
				{...props}
				collisionPadding={collisionPadding}
				data-primitive="popover-content"
				sideOffset={sideOffset}
				style={measures("popover", style)}
			/>
		</Popover.Portal>
	);
}

const Grouped = createContext(false);

export function TooltipGroup({ children }: { readonly children: ReactNode }) {
	return (
		<Tooltip.Provider delayDuration={500} skipDelayDuration={300}>
			<Grouped value={true}>{children}</Grouped>
		</Tooltip.Provider>
	);
}

export function TooltipRoot(props: PopupRootProps) {
	const root = <Tooltip.Root {...props} />;
	return use(Grouped) ? root : <TooltipGroup>{root}</TooltipGroup>;
}

export function TooltipContent({ style, sideOffset = 4, collisionPadding = 8, ...props }: PlacedProps) {
	return (
		<Tooltip.Portal>
			<Tooltip.Content
				{...props}
				collisionPadding={collisionPadding}
				data-primitive="tooltip-content"
				sideOffset={sideOffset}
				style={measures("tooltip", style)}
			/>
		</Tooltip.Portal>
	);
}

export function HoverCardRoot(props: ComponentProps<typeof HoverCardParts.Root>) {
	return <HoverCard.Root {...props} />;
}

export function HoverCardContent({ style, sideOffset = 4, collisionPadding = 8, ...props }: PlacedProps) {
	return (
		<HoverCard.Portal>
			<HoverCard.Content
				{...props}
				collisionPadding={collisionPadding}
				data-primitive="hover-card-content"
				sideOffset={sideOffset}
				style={measures("hover-card", style)}
			/>
		</HoverCard.Portal>
	);
}
