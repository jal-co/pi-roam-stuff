import { useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { AccountDetails } from "./account-details.tsx";
import { ErrorLine, Loading } from "./primitives.web.ts";
import { timestamp } from "./limits.ts";
import { messages } from "./messages.ts";
import { RefreshButton } from "./refresh-button.tsx";
import { useSubscriptionsData } from "./usage-data.ts";

/** Every account's limits, on Usage's page. Only an owner sees them. */
export function AccountsSection() {
	const me = useMe();
	return me?.kind === "person" && me.owner ? <Accounts /> : null;
}

function Accounts() {
	const { t } = useMessages(messages);
	const { accounts, loading, error, now, refresh } = useSubscriptionsData(true);
	const checkedAt = accounts.find((account) => account.usage && !account.stale)?.usage?.checkedAt;
	return (
		<section aria-label={t("title")} className="@container flex flex-col gap-4" data-subscriptions-accounts="">
			<header className="flex min-h-8 items-center gap-2">
				<h2 className="me-auto text-base font-medium">{t("title")}</h2>
				{checkedAt ? <span className="hidden text-muted-foreground @md:inline">{t("checked", timestamp(checkedAt))}</span> : null}
				<RefreshButton loading={loading} onRefresh={refresh} />
			</header>
			<ErrorLine text={error} />
			{accounts.length > 0 ? (
				<div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
					{accounts.map((account) => (
						<div className="min-w-0 rounded-xl border bg-card p-4 text-card-foreground" key={account.providerId}>
							<AccountDetails account={account} now={now} />
						</div>
					))}
				</div>
			) : loading ? (
				<Loading>{t("loading")}</Loading>
			) : error ? null : (
				<p className="text-muted-foreground">
					{t("noAccounts")}. {t("noAccountsHint")}
				</p>
			)}
		</section>
	);
}
