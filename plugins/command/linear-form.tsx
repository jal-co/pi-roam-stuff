// The Linear key and the repositories' folders, set on the board: a 1Password item where that plugin is, else a pasted key.
import { useAction, useComponent, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useId, useState } from "react";
import type { BoardId } from "./contract.ts";
import { Button, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, ErrorLine, Field, FieldDescription, FieldLabel, Input, Loading, Modal } from "./kit/kit.js";
import { Busy } from "./launch.tsx";
import { type LinearState, LinearSetup } from "./linear-setup.ts";
import { PickSecret } from "./pick-secret.ts";

const NO_READ = [] as const;
const KEYS = "https://linear.app/settings/account/security";

export function LinearForm({ board, teams, onSaved, onClose }: { readonly board: BoardId; readonly teams: readonly string[]; readonly onSaved: () => void; readonly onClose: () => void }) {
	const hold = useHeld(LinearSetup, {}, NO_READ);
	const setup = hold.kind === "ready" ? hold.held.plain : undefined;
	const { run, pending, error } = useAction(setup);
	const [state, setState] = useState<LinearState>();
	useEffect(() => {
		if (setup !== undefined) void run((ctx) => setup.read({}, ctx)).then((result) => result.kind === "done" && setState(result.value));
	}, [setup, run]);
	const refused = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? hold.why : undefined;
	return (
		<Modal onClose={onClose}>
			<DialogContent className="font-sans sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Linear</DialogTitle>
					<DialogDescription>
						Reads your issues with a personal API key.{" "}
						<a className="underline underline-offset-3 hover:text-foreground" href={KEYS} rel="noreferrer" target="_blank">Make one in Linear</a>
					</DialogDescription>
				</DialogHeader>
				{state === undefined || setup === undefined ? (
					(refused ?? error) ? <ErrorLine text={refused ?? error} /> : <Loading>Loading…</Loading>
				) : (
					<Fields
						state={state}
						teams={teams}
						busy={pending}
						error={error}
						onClose={onClose}
						save={async (next) => {
							const result = await run((ctx) => setup.save({ board, ...next }, ctx));
							if (result.kind !== "done") return;
							onSaved();
							onClose();
						}}
					/>
				)}
			</DialogContent>
		</Modal>
	);
}

type Next = { readonly reference: string; readonly pasted: string; readonly folders: { team: string; folder: string }[] };

function Fields({ state, teams, busy, error, save, onClose }: { readonly state: LinearState; readonly teams: readonly string[]; readonly busy: boolean; readonly error: string | undefined; readonly save: (next: Next) => Promise<void>; readonly onClose: () => void }) {
	const id = useId();
	const Pick = useComponent(PickSecret);
	const [reference, setReference] = useState(state.reference);
	const [pasted, setPasted] = useState("");
	const [pasting, setPasting] = useState(state.key === "pasted");
	const [folders, setFolders] = useState<Readonly<Record<string, string>>>(() => Object.fromEntries(state.folders.map(({ team, folder }) => [team, folder])));
	const all = [...new Set([...teams, ...state.folders.map(({ team }) => team)])].sort();
	const paste = Pick === undefined || pasting;
	const keyed = paste ? pasted.trim() !== "" || state.key !== "none" : reference !== "";
	return (
		<form
			className="contents"
			onSubmit={(event) => {
				event.preventDefault();
				if (busy || !keyed) return;
				void save({
					reference: !paste && reference !== state.reference ? reference : "",
					pasted: paste ? pasted.trim() : "",
					folders: all.flatMap((team) => ((folders[team] ?? "").trim() === "" ? [] : [{ team, folder: folders[team]!.trim() }])),
				});
			}}
		>
			<div className="flex max-h-[60dvh] flex-col gap-4 overflow-y-auto">
				<Field>
					<div className="flex items-center justify-between gap-2">
						<FieldLabel htmlFor={`${id}-key`}>API key</FieldLabel>
						{Pick !== undefined && (
							<Button disabled={busy} onClick={() => setPasting(!pasting)} size="xs" type="button" variant="ghost">{pasting ? "Use 1Password" : "Paste a key"}</Button>
						)}
					</div>
					{paste ? (
						<Input
							autoComplete="off"
							disabled={busy}
							id={`${id}-key`}
							onChange={(event) => setPasted(event.currentTarget.value)}
							placeholder={state.key === "none" ? "lin_api_…" : "Keep the key there is"}
							spellCheck={false}
							type="password"
							value={pasted}
						/>
					) : (
						<Pick disabled={busy} id={`${id}-key`} onPick={setReference} value={reference} />
					)}
				</Field>
				{all.length > 0 && (
					<div aria-labelledby={`${id}-folders`} className="flex flex-col gap-3" role="group">
						<div className="flex flex-col gap-1">
							<span className="font-medium" id={`${id}-folders`}>Repository folders</span>
							<FieldDescription>Where a task from each team's issues starts.</FieldDescription>
						</div>
						{all.map((team) => (
							<div className="flex items-center gap-3" key={team}>
								<label className="w-16 shrink-0 truncate text-muted-foreground" htmlFor={`${id}-${team}`} title={team}>{team}</label>
								<Input
									autoCapitalize="none"
									disabled={busy}
									id={`${id}-${team}`}
									onChange={(event) => {
										const { value } = event.currentTarget;
										setFolders((now) => ({ ...now, [team]: value }));
									}}
									placeholder="~/dev/repository"
									spellCheck={false}
									value={folders[team] ?? ""}
								/>
							</div>
						))}
					</div>
				)}
			</div>
			<ErrorLine text={error} />
			<DialogFooter>
				<Button onClick={onClose} type="button" variant="ghost">Cancel</Button>
				<Button disabled={busy || !keyed} type="submit">{busy && <Busy />}Save</Button>
			</DialogFooter>
		</form>
	);
}
