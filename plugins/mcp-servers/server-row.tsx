// One server or app: a line that opens to what is wrong with it and the tools it has.
import type { McpTool } from "@earendil-works/pi-roam/v1/mcp";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import { cn } from "./cn.ts";
import { ChevronRightIcon } from "./drawn/icons.js";
import { Button, Collapsible } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import type { Found } from "./search.ts";

const FIRST = 20;

export type Tone = "good" | "wait" | "bad" | "none";
const DOT: Record<Tone, string> = { good: "bg-success", wait: "bg-warning", bad: "bg-destructive", none: "bg-muted-foreground" };

export function Rows({ children }: { readonly children: ReactNode }) {
	return <ul className="divide-y overflow-hidden rounded-xl border bg-card text-card-foreground">{children}</ul>;
}

export function ServerRow({
	id,
	mark,
	name,
	detail,
	tone,
	state,
	facts,
	query,
	found,
	children,
}: {
	readonly id: string;
	readonly mark: ReactNode;
	readonly name: string;
	readonly detail?: string | undefined;
	readonly tone: Tone;
	readonly state: string;
	readonly facts: readonly string[];
	readonly query: string;
	readonly found: Found;
	/** What it says before its tools. */
	readonly children?: ReactNode;
}) {
	// A press holds for the search it was made in: another search opens what it finds.
	const [pressed, setPressed] = useState<{ readonly query: string; readonly open: boolean }>();
	const open = pressed?.query === query ? pressed.open : found.byTool;
	return (
		<li data-mcp-row={id}>
			<Collapsible.Root onOpenChange={(next: boolean) => setPressed({ query, open: next })} open={open}>
				<Collapsible.Trigger className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:-outline-offset-3">
					<span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">{mark}</span>
					<span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-0.5">
						<span className="min-w-0 flex-1 basis-40">
							<span className="block truncate font-medium">{name}</span>
							{detail ? <span className="block truncate text-muted-foreground">{detail}</span> : null}
						</span>
						<span className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-muted-foreground tabular-nums max-sm:basis-full">
							{facts.map((fact) => (
								<span key={fact}>{fact}</span>
							))}
							<span className={cn("flex items-center gap-1.5 sm:w-32", tone === "bad" && "text-destructive", tone === "wait" && "text-warning")} data-mcp-state={tone}>
								<span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", DOT[tone])} />
								{state}
							</span>
						</span>
					</span>
					<ChevronRightIcon aria-hidden="true" className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none", open && "rotate-90")} />
				</Collapsible.Trigger>
				<Collapsible.Content>
					<div className="flex flex-col gap-3 px-4 pt-1 pb-4 sm:pl-12">
						{children}
						<Tools key={query} tools={found.tools} />
					</div>
				</Collapsible.Content>
			</Collapsible.Root>
		</li>
	);
}

function Tools({ tools }: { readonly tools: readonly McpTool[] }) {
	const { t } = useMessages(messages);
	const [all, setAll] = useState(false);
	if (tools.length === 0) return <p className="text-muted-foreground">{t("noTools")}</p>;
	return (
		<>
			<ul className="flex flex-col gap-2.5 select-text">
				{(all ? tools : tools.slice(0, FIRST)).map(({ name, title, description }) => (
					<li className="min-w-0" data-mcp-tool={name} key={name}>
						<p className="font-mono text-xs break-words">{name}</p>
						<p className="line-clamp-2 break-words text-muted-foreground">{description === name ? title : description || title}</p>
					</li>
				))}
			</ul>
			{all || tools.length <= FIRST ? null : (
				<Button className="self-start" data-mcp-all="" onClick={() => setAll(true)} size="small" variant="outline">
					{t("showAll", tools.length)}
				</Button>
			)}
		</>
	);
}
