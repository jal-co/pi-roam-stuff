import { useComponent, useMessages, usePopup } from "@earendil-works/pi-roam/v1/web";
import { type ReactElement, useRef } from "react";
import { AccountDetails } from "./account-details.tsx";
import type { SubscriptionAccount } from "./contract.ts";
import { Button, Popover, PopoverContent, PopoverTrigger } from "./kit/kit.js";
import { messages } from "./messages.ts";
import { UsageButton } from "./pages.ts";
import { RefreshButton } from "./refresh-button.tsx";

/** What the popover's buttons do. */
export interface LimitsActions {
	readonly loading: boolean;
	readonly refresh: () => void;
	readonly inSidebar: boolean;
	readonly toggleSidebar: () => void;
}

export function LimitsPopover({
	accounts,
	now,
	actions,
	side,
	children,
}: {
	readonly accounts: readonly SubscriptionAccount[];
	readonly now: number;
	readonly actions: LimitsActions;
	readonly side: "top" | "right";
	readonly children: ReactElement;
}) {
	const { t } = useMessages(messages);
	const { open, onOpenChange: setOpen } = usePopup();
	const ToUsage = useComponent(UsageButton);
	const left = useRef(false);
	const leaving = (act: () => void) => () => {
		setOpen(false);
		act();
	};
	const tools = (
		<>
			{ToUsage ? (
				<ToUsage
					onPress={() => {
						left.current = true;
						setOpen(false);
					}}
				/>
			) : null}
			<RefreshButton loading={actions.loading} onRefresh={actions.refresh} />
		</>
	);
	return (
		<Popover onOpenChange={setOpen} open={open}>
			<PopoverTrigger asChild>{children}</PopoverTrigger>
			<PopoverContent
				align={side === "top" ? "center" : "end"}
				aria-label={t("title")}
				className="max-h-(--radix-popover-content-available-height) w-72 gap-0 p-0 font-sans"
				collisionPadding={8}
				data-subscriptions-popover=""
				onCloseAutoFocus={(event: Event) => {
					// Focus back on the mark would open its tooltip over the page just opened.
					if (left.current) event.preventDefault();
					left.current = false;
				}}
				side={side}
			>
				<div className="flex min-h-0 flex-col gap-5 overflow-y-auto p-3">
					{accounts.map((account, at) => (
						<AccountDetails
							account={account}
							key={account.providerId}
							now={now}
							tools={at === 0 ? tools : undefined}
						/>
					))}
				</div>
				{actions.inSidebar ? null : (
					<div className="shrink-0 border-t p-1.5">
						<Button
							className="text-muted-foreground"
							data-subscriptions-pop-toggle=""
							onClick={leaving(actions.toggleSidebar)}
							size="sm"
							variant="ghost"
						>
							{t("showSidebarPane")}
						</Button>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}
