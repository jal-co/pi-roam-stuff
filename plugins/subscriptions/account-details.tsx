import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { AccountMark } from "./account-mark.tsx";
import type { SubscriptionAccount, UsageWindow } from "./contract.ts";
import { CreditsOffSwitch } from "./credits-off-switch.tsx";
import { Facts } from "./facts.tsx";
import { ChevronRightIcon } from "./drawn/icons.js";
import { Button, Collapsible, ErrorLine } from "./primitives.web.ts";
import { LimitMeter } from "./limit-meter.tsx";
import { accountFacts, allowanceFacts, limitsOf, timestamp } from "./limits.ts";
import { messages } from "./messages.ts";
import { tintOf } from "./tint.ts";
import { EXTRA_USAGE_OFF } from "./window-math.ts";

/** Everything one account reports: its limits, balance and allowances. */
export function AccountDetails({
	account,
	now,
	tools,
}: {
	readonly account: SubscriptionAccount;
	readonly now: number;
	/** Buttons at the end of the header. */
	readonly tools?: ReactNode;
}) {
	const { t } = useMessages(messages);
	const { usage, error, stale } = account;
	const { shown, unused } = limitsOf(account);
	const claude = account.provider === "anthropic";
	// The switch says it for a Claude account.
	const facts = accountFacts(account).filter(([label]) => !claude || label !== EXTRA_USAGE_OFF.label);
	const allowances = usage?.allowances ?? [];
	const metered = new Set(usage?.windows.map((limit) => limit.meteredFeature));
	const others = allowances.filter((allowance) => !metered.has(allowance.quotaId));
	const empty = usage && shown.length === 0 && facts.length === 0 && others.length === 0;
	const meter = (limit: UsageWindow) => {
		const allowance = allowances.find((each) => each.quotaId === limit.meteredFeature);
		return (
			<div className="flex flex-col gap-1.5" key={`${limit.limitName}:${limit.kind}:${limit.durationSeconds}`}>
				<LimitMeter limit={limit} now={now} tint={tintOf(account)} />
				{allowance ? <Facts facts={allowanceFacts(allowance)} /> : null}
			</div>
		);
	};
	return (
		<section
			aria-label={account.accountName}
			className="flex flex-col gap-3"
			data-subscription-account={account.providerId}
		>
			<AccountHeader account={account}>{tools}</AccountHeader>
			<ErrorLine text={error ?? undefined} />
			{stale && usage ? (
				<p className="text-xs text-muted-foreground">{t("lastChecked", timestamp(usage.checkedAt))}</p>
			) : null}
			{shown.map(meter)}
			<Facts facts={facts} />
			{claude ? <CreditsOffSwitch account={account} /> : null}
			{unused.length > 0 ? <Fold title={t("unusedLimits", unused.length)}>{unused.map(meter)}</Fold> : null}
			{others.length > 0 ? (
				<Fold title={t("otherAllowances")}>
					{others.map((allowance) => (
						<div className="flex flex-col gap-1" key={allowance.quotaId}>
							<span className="font-medium">{allowance.label}</span>
							<Facts facts={allowanceFacts(allowance)} />
						</div>
					))}
				</Fold>
			) : null}
			{account.provider === "openai" && !error ? (
				<Button asChild className="self-start" size="small" variant="outline">
					<a href="https://chatgpt.com/settings/usage" rel="noopener noreferrer" target="_blank">
						{t("viewChatGPTUsage")}
					</a>
				</Button>
			) : empty ? (
				<p className="text-muted-foreground">{t("noMetered")}</p>
			) : null}
		</section>
	);
}

export function AccountHeader({
	account,
	children,
}: {
	readonly account: SubscriptionAccount;
	readonly children?: ReactNode;
}) {
	return (
		<header className="flex h-7 items-center gap-2">
			<AccountMark account={account} />
			<h3 className="min-w-0 flex-1 truncate text-sm font-medium">{account.accountName}</h3>
			{account.usage?.plan ? <span className="shrink-0 text-muted-foreground">{account.usage.plan}</span> : null}
			{children ? <span className="-me-1.5 flex shrink-0">{children}</span> : null}
		</header>
	);
}

function Fold({ title, children }: { readonly title: string; readonly children: ReactNode }) {
	return (
		<Collapsible.Root>
			<Collapsible.Trigger asChild>
				<Button className="group -ms-2 text-muted-foreground" size="small" variant="ghost">
					<ChevronRightIcon className="transition-transform group-data-[state=open]:rotate-90" />
					{title}
				</Button>
			</Collapsible.Trigger>
			<Collapsible.Content className="flex flex-col gap-3 pt-2">{children}</Collapsible.Content>
		</Collapsible.Root>
	);
}
