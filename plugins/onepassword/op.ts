// 1Password through its command line. Values pass through this process's memory only: no message of an error holds what
// `op` printed.
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import type { FieldRow, ItemRef, ItemRow, PageItem, Trouble } from "./contract.ts";

/** Where a person's own tools are, which an app's server has no `PATH` for. */
const TOOLS = [join(homedir(), ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"].join(":");

export class OpFailed extends Error {
	readonly trouble: Trouble;
	constructor(trouble: Trouble) {
		super({ noOp: "op isn't installed", signedOut: "1Password isn't signed in", offline: "1Password didn't answer" }[trouble]);
		this.trouble = trouble;
	}
}

/** Runs `op`, signed in with `token` (`ONEPASSWORD_OP` names another program, for tests). */
function op(args: readonly string[], token: string | undefined): Promise<string> {
	if (token === undefined) return Promise.reject(new OpFailed("signedOut"));
	return new Promise((resolve, reject) => {
		execFile(
			process.env.ONEPASSWORD_OP ?? "op",
			[...args, "--format", "json"],
			{
				encoding: "utf8",
				timeout: 20_000,
				maxBuffer: 32 * 1024 * 1024,
				env: { HOME: homedir(), PATH: TOOLS, OP_BIOMETRIC_UNLOCK_ENABLED: "false", OP_SERVICE_ACCOUNT_TOKEN: token },
			},
			(error, stdout, stderr) => {
				if (error === null) return resolve(stdout);
				if ((error as NodeJS.ErrnoException).code === "ENOENT") return reject(new OpFailed("noOp"));
				const refused = /not (currently )?signed in|unauthori[sz]ed|authenticat|service account token|deserializ|\b40[13]\b/i.test(stderr);
				reject(new OpFailed(refused ? "signedOut" : "offline"));
			},
		);
	});
}

type RawItem = {
	readonly id: string;
	readonly title?: string;
	readonly category?: string;
	readonly created_at?: string;
	readonly vault: { readonly id: string; readonly name?: string };
};
type RawField = {
	readonly id: string;
	readonly type?: string;
	readonly purpose?: string;
	readonly label?: string;
	readonly value?: string;
	readonly totp?: string;
	readonly ssh_formats?: { readonly openssh?: { readonly value?: string } };
};

export async function listItems(token: string | undefined): Promise<PageItem[]> {
	const items = JSON.parse((await op(["item", "list"], token)) || "[]") as RawItem[] | null;
	return (items ?? [])
		.map(({ id, title = "", category = "", created_at = "", vault }) => ({
			vault: vault.id,
			item: id,
			title: title.slice(0, 500) || id,
			vaultName: (vault.name ?? "").slice(0, 500),
			category: category.slice(0, 500),
			added: created_at.slice(0, 500),
		}))
		.sort((a, b) => a.title.localeCompare(b.title));
}

export type Field = FieldRow & { readonly value: string };

const kindOf = ({ type }: RawField): FieldRow["kind"] =>
	type === "OTP" ? "code" : type === "CONCEALED" || type === "SSHKEY" ? "secret" : "text";

/** An item's fields that hold something, with their values: for the server only. */
export async function readFields({ vault, item }: ItemRef, token: string | undefined): Promise<Field[]> {
	const { fields = [] } = JSON.parse(await op(["item", "get", item, "--vault", vault], token)) as { fields?: RawField[] };
	return fields.flatMap((field) => {
		const value = field.type === "OTP" ? field.totp : (field.ssh_formats?.openssh?.value ?? field.value);
		return value === undefined || value === ""
			? []
			: [{ id: field.id.slice(0, 500), label: (field.label || field.id).slice(0, 500), kind: kindOf(field), value }];
	});
}

/** The field named `name`, or without one the item's only secret. A string says why there is none. */
export function fieldOf<T extends FieldRow>(fields: readonly T[], name: string | undefined): T | string {
	const labels = fields.map(({ label }) => label).join(", ") || "none";
	if (name !== undefined) {
		const same = (each: string) => each.toLowerCase() === name.toLowerCase();
		const found = fields.find(({ id }) => id === name) ?? fields.find(({ label }) => same(label));
		return found ?? `it has no field "${name}" (it has: ${labels})`;
	}
	const secrets = fields.filter(({ kind }) => kind === "secret");
	const [only] = secrets.length > 0 ? secrets : fields;
	if (only === undefined) return "it has nothing to use";
	return secrets.length === 1 || fields.length === 1 ? only : `say which field (it has: ${labels})`;
}

/** The item an agent means by its id or its exact title. A string says why there is none. */
export function itemOf(items: readonly ItemRow[], name: string): ItemRow | string {
	const byId = items.find(({ item }) => item === name);
	if (byId !== undefined) return byId;
	const named = items.filter(({ title }) => title.toLowerCase() === name.trim().toLowerCase());
	if (named.length > 1) return `${named.length} items are called "${name}": use an id (${named.map(({ item }) => item).join(", ")})`;
	return named[0] ?? `no item is called "${name}": search for it first`;
}
