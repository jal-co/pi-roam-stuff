// Reads the value a 1Password reference (`op://vault/item/field`) names, for Command's server: Command serves this
// registry, and the 1Password plugin, where it is installed, puts its reader there. Server code only. Two plugins share
// no code, so this file is copied into both.
import { type Context, plugin } from "@earendil-works/pi-roam/v1";

export type SecretReader = (reference: string, context: Context) => Promise<string>;

export const ReadSecret = plugin("jalco.command").registry<SecretReader, SecretReader | undefined>("read-secret", { version: 1 });
