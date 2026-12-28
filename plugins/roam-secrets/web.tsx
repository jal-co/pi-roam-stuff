// The secret request's form on the page: a password field, where to remember the value, how long, and Save or Decline.
// In the transcript's compact card the form opens its full sheet as it mounts, so the dialog appears in front of the
// person; in the sheet (and the Inbox) it draws the fields directly. The value goes straight to the server through
// `SecretAnswer.submit` and never through the request's checked answer.

import { defineFacet, type Static, Translations } from "@earendil-works/pi-roam/v1";
import {
	appView,
	Components,
	componentOf,
	KeyIcon,
	type RequestFormProps,
	requestForm,
	useAction,
	useHeld,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { useEffect, useId, useState } from "react";
import { SecretAnswer, SecretAsk, type SecretLifetime, type SecretScope, SecretsApp } from "./contract.ts";
import { EyeIcon, EyeOffIcon } from "./drawn/icons.js";
import { Button, ErrorLine, Field, Input, InputGroup, Radio, Spinner } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import { Entry, SavedListPart } from "./parts.ts";
import { roamSecretsPlugin } from "./plugin.ts";
import { SavedList, SecretsAppView } from "./secrets-app.tsx";
import { RailEntry, SecretsRailEntry } from "./secrets-rail-entry.tsx";
import "./drawn/layout.css";

type Props = RequestFormProps<Static<typeof SecretAsk.input>, Static<typeof SecretAsk.answer>>;

const NO_READ = [] as const;
// This Pi has no projects, so the form offers only the two scopes that mean something here.
const SCOPES: readonly SecretScope[] = ["conversation", "global"];
const LIFETIMES: readonly SecretLifetime[] = ["once", "10m", "1d", "1mo", "forever"];

export function SecretForm(props: Props) {
	const { t } = useMessages(messages);
	const id = useId();
	const { request, input, compact, canAnswer, refreshing, pending, failed, openSheet, decline } = props;
	const answering = canAnswer || refreshing;
	const hold = useHeld(SecretAnswer, answering ? {} : undefined, NO_READ);
	const action = useAction(hold.kind === "ready" ? hold.held.plain : undefined);
	const [value, setValue] = useState("");
	const [show, setShow] = useState(false);
	const [scope, setScope] = useState<SecretScope>("conversation");
	const [lifetime, setLifetime] = useState<SecretLifetime>("once");

	// The compact card in the transcript opens the full dialog as soon as it appears. The effect runs once per
	// canAnswer turn, so closing the sheet leaves the card's button to reopen it.
	useEffect(() => {
		if (compact && canAnswer) openSheet();
	}, [compact, canAnswer, openSheet]);

	if (compact) {
		if (!canAnswer && !refreshing) return null;
		return (
			<div data-ui="secrets">
				<Button className="font-sans" data-secret-open="" disabled={!canAnswer} onClick={openSheet}>
					{t("enter")}
				</Button>
			</div>
		);
	}
	if (!canAnswer && !refreshing) return null;

	const busy = pending || action.pending;
	const disabled = busy || refreshing;
	const missing = value.length === 0;
	const error = action.error ?? (failed ? t("answerFailed") : undefined);
	const submit = () => {
		if (!canAnswer || busy || missing || hold.kind !== "ready") return;
		const plain = hold.held.plain;
		void action.run(async (ctx) => {
			await plain.submit({ request, value, scope, lifetime }, ctx);
			setValue("");
			setShow(false);
		});
	};
	return (
		<div data-secret-form="" data-ui="secrets" hidden={refreshing} inert={refreshing || busy}>
			<form
				className="font-sans"
				onSubmit={(event) => {
					event.preventDefault();
					submit();
				}}
			>
				<Field.Group>
					<Field.Root invalid={missing && action.error !== undefined}>
						<Field.Label htmlFor={id}>{t("value")}</Field.Label>
						<InputGroup.Root>
							<Input
								autoComplete="new-password"
								autoFocus
								data-secret-value={input.name}
								disabled={disabled}
								id={id}
								onChange={(event) => setValue(event.currentTarget.value)}
								placeholder={t("valuePlaceholder")}
								spellCheck={false}
								type={show ? "text" :"password"}
								value={value}
							/>
							<InputGroup.Addon align="end">
								<Button
									variant="ghost"
									aria-label={t(show ? "hide" : "show")}
									data-secret-show={show ? "shown" : "hidden"}
									disabled={disabled}
									onClick={() => setShow(!show)}
									iconOnly size="tiny"
									title={t(show ? "hide" : "show")}
								>
									{show ? <EyeOffIcon /> : <EyeIcon />}
								</Button>
							</InputGroup.Addon>
						</InputGroup.Root>
						<Field.Description>{t("valueHint")}</Field.Description>
					</Field.Root>
					<Options data="scope" disabled={disabled} labels={{ conversation: t("scopeConversation"), project: t("scopeProject"), global: t("scopeGlobal") }} legend={t("scope")} of={SCOPES} onPick={setScope} picked={scope} />
					<Options data="lifetime" disabled={disabled} labels={{ once: t("lifetimeOnce"), "10m": t("lifetime10m"), "1d": t("lifetime1d"), "1mo": t("lifetime1mo"), forever: t("lifetimeForever") }} legend={t("lifetime")} of={LIFETIMES} onPick={setLifetime} picked={lifetime} />
					<ErrorLine text={error} />
					<div className="flex justify-end gap-2">
						<Button data-secret-decline="" disabled={busy} onClick={() => void decline()} type="button" variant="ghost">
							{t("decline")}
						</Button>
						<Button data-secret-submit="" disabled={disabled || missing} type="submit">
							{busy ? <Spinner /> : null}
							{t(busy ? "submitting" : "submit")}
						</Button>
					</div>
				</Field.Group>
			</form>
		</div>
	);
}

/** One choice of a few, side by side and wrapping: the whole form fits a short screen. */
function Options<T extends SecretScope | SecretLifetime>({
	legend,
	data,
	of,
	labels,
	picked,
	onPick,
	disabled,
}: {
	readonly legend: string;
	readonly data: "scope" | "lifetime";
	readonly of: readonly T[];
	readonly labels: Readonly<Record<T, string>>;
	readonly picked: T;
	readonly onPick: (next: T) => void;
	readonly disabled: boolean;
}) {
	const id = useId();
	return (
		<Field.Set>
			<Field.Legend>{legend}</Field.Legend>
			<Radio.Group
				aria-label={legend}
				className="flex flex-wrap gap-x-5 gap-y-1"
				disabled={disabled}
				onValueChange={(next: string) => {
					const option = of.find((each) => each === next);
					if (option !== undefined) onPick(option);
				}}
				value={picked}
			>
				{of.map((option) => (
					<div className="flex min-h-6 items-center gap-2 pointer-coarse:min-h-11" key={option}>
						<Radio.Item id={`${id}-${option}`} value={option} {...{ [`data-secret-${data}`]: option }} />
						<Field.Label className="font-normal" htmlFor={`${id}-${option}`}>{labels[option]}</Field.Label>
					</div>
				))}
			</Radio.Group>
		</Field.Set>
	);
}

export default defineFacet((_host, self) => {
	requestForm(self, SecretAsk, SecretForm);
	appView(self, {
		id: SecretsApp,
		title: messages.message("appTitle"),
		icon: KeyIcon,
		component: SecretsAppView,
	});
	self.contribute(CodingRailSections, [
		{
			slot: "header",
			part: roamSecretsPlugin.id("rail-entry"),
			// AI Quota is 3 (under Search, 2): this sits directly below it.
			order: 4,
			component: RailEntry,
		},
	]);
	self.contribute(Components, [componentOf(Entry, SecretsRailEntry), componentOf(SavedListPart, SavedList)]);
	self.contribute(Translations, messages.translations);
});
