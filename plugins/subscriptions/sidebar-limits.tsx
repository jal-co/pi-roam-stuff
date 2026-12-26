import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { SubscriptionAccount } from "./contract.ts";
import { Button, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./kit/kit.js";
import { fullest, limitsOf, limitView, money, percent } from "./limits.ts";
import { type LimitsActions, LimitsPopover } from "./limits-popover.tsx";
import { messages } from "./messages.ts";
import { RingedMark } from "./ringed-mark.tsx";

/** A row of the accounts' marks above the sidebar's foot. Hover shows an account's limits, a press everything on it. */
export function SidebarLimits({
	accounts,
	now,
	actions,
}: {
	readonly accounts: readonly SubscriptionAccount[];
	readonly now: number;
	readonly actions: LimitsActions;
}) {
	const { t } = useMessages(messages);
	return (
		<section
			aria-label={t("title")}
			className="flex max-h-44 flex-wrap gap-1 overflow-y-auto border-t p-2 font-sans"
			data-subscriptions-rail=""
		>
			<TooltipProvider delayDuration={200} disableHoverableContent>
				{accounts.map((account) => {
					const [limit] = fullest(limitsOf(account).shown, 1);
					return (
						<Tooltip key={account.providerId}>
							<LimitsPopover accounts={[account]} actions={actions} now={now} side="top">
								<TooltipTrigger asChild>
									<Button
										aria-label={account.accountName}
										className="size-9 text-sidebar-foreground"
										data-subscription-row={account.providerId}
										size="icon"
										variant="ghost"
									>
										<RingedMark account={account} limit={limit && limitView(limit, now)} size={26} />
									</Button>
								</TooltipTrigger>
							</LimitsPopover>
							<TooltipContent
								className="flex-col items-stretch gap-1 font-sans"
								collisionPadding={8}
								data-subscriptions-tooltip=""
								side="top"
							>
								<Summary account={account} now={now} />
							</TooltipContent>
						</Tooltip>
					);
				})}
			</TooltipProvider>
		</section>
	);
}

function Summary({ account, now }: { readonly account: SubscriptionAccount; readonly now: number }) {
	const { t } = useMessages(messages);
	const { usage } = account;
	const limits = limitsOf(account).shown;
	return (
		<>
			<span className="font-medium break-words">{account.accountName}</span>
			{limits.map((limit) => {
				const view = limitView(limit, now);
				return (
					<span className="flex justify-between gap-4 tabular-nums" key={`${view.label}:${limit.kind}`}>
						<span>
							{view.label} {percent(view.used)}
						</span>
						<span className="shrink-0 opacity-75">{view.resets}</span>
					</span>
				);
			})}
			{limits.length > 0 ? null : usage?.balance ? (
				<span className="tabular-nums">{money(usage.balance.currency, usage.balance.available)}</span>
			) : account.error ? (
				<span>{t("unavailable")}</span>
			) : null}
		</>
	);
}
