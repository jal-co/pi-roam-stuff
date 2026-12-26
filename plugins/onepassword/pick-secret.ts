// A button that lets the owner choose a field of a 1Password item, for other plugins' forms: it answers a reference
// (`op://vault/item/field`) for their server to read with `op`. Two plugins share no code, so this file is copied into
// those that use it. Without this plugin `useComponent(PickSecret)` gives nothing.
import { plugin } from "@earendil-works/pi-roam/v1/web";

export type PickSecretProps = {
	/** The reference chosen before, shown by its item's name. */
	readonly value: string;
	readonly onPick: (reference: string) => void;
	readonly id?: string;
	readonly disabled?: boolean;
};

export const PickSecret = plugin("jalco.onepassword").component<PickSecretProps>("pick");
