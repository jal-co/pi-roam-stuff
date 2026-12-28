// The question about a secret: which item, why, the whole command, and for how long. Stands above the composer.
import type { Static } from "@earendil-works/pi-roam/v1";
import { type RequestFormProps, useAction, useHeld, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { Allow, type HowLong, type UseItem } from "./contract.ts";
import { KeyRoundIcon } from "./drawn/icons.js";
import { Button, ErrorLine } from "./primitives.web.ts";
import { messages } from "./messages.ts";

type Props = RequestFormProps<Static<typeof UseItem.input>, Static<typeof UseItem.answer>>;

const NO_READ = [] as const;

export function UseForm({ request, input, canAnswer, refreshing, pending, failed, decline }: Props) {
	const { t } = useMessages(messages);
	const me = useMe();
	const owner = me?.kind === "person" && me.owner;
	const hold = useHeld(Allow, owner && (canAnswer || refreshing) ? {} : undefined, NO_READ);
	const held = hold.kind === "ready" ? hold.held.plain : undefined;
	const action = useAction(held);
	if (!canAnswer && !refreshing) return null;
	const busy = pending || action.pending || refreshing;
	const allow = (how: HowLong) => () => {
		if (held !== undefined) void action.run((ctx) => held.allow({ request, how }, ctx));
	};
	return (
		<div data-ask-dock="" data-secret-use="" data-ui="onepassword" style={{ display: "contents" }}>
			<div className="flex w-full min-w-0 flex-col gap-3 font-sans text-sm text-foreground">
				<ErrorLine text={action.error ?? (failed ? t("failed") : undefined)} />
				{/* One item is named above, by the request's title. */}
				<ul className="flex min-w-0 flex-col gap-1">
					{input.items.map(({ item, title, vaultName }) => (
						<li className="flex min-w-0 items-center gap-2" key={item}>
							<KeyRoundIcon className="size-4 shrink-0 text-muted-foreground" />
							{input.items.length > 1 ? <span className="min-w-0 truncate font-medium">{title}</span> : null}
							<span className="max-w-2/5 shrink-0 truncate text-muted-foreground">{t("from", vaultName)}</span>
						</li>
					))}
				</ul>
				<p className="wrap-anywhere text-muted-foreground">{input.reason}</p>
				<pre
					aria-label={t("command")}
					className="max-h-48 overflow-y-auto rounded-md border p-3 font-mono text-xs whitespace-pre-wrap wrap-anywhere"
					role="region"
					tabIndex={0}
				>
					{input.command}
				</pre>
				{me !== undefined && !owner ? (
					<p className="text-muted-foreground">{t("onlyOwner")}</p>
				) : (
					<div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end">
						<Button className="sm:mr-auto" disabled={busy} onClick={() => void decline()} variant="ghost">
							{t("decline")}
						</Button>
						<Button disabled={busy || held === undefined} onClick={allow("always")} variant="outline">
							{t("always")}
						</Button>
						<Button disabled={busy || held === undefined} onClick={allow("chat")} variant="outline">
							{t("chat")}
						</Button>
						<Button disabled={busy || held === undefined} onClick={allow("once")}>
							{t("once")}
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
