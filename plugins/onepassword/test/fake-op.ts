// A stand-in for `op` with two vaults, as `ONEPASSWORD_OP` runs it. It refuses any sign-in but "good".
import { chmod, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const VALUE = "blue-harbor-lantern";
const AGENTS = { id: "vaultagents1", name: "Agents" };
const WEBSITE = { id: "vaultwebsite", name: "Website" };
const hidden = (id: string, label: string, value: string) => ({ id, type: "CONCEALED", label, value });
const ITEMS = [
	{ id: "itemdeploykey", title: "Deploy key", category: "API_CREDENTIAL", vault: AGENTS, fields: [hidden("credential", "credential", VALUE), { id: "notesPlain", type: "STRING", label: "notesPlain", value: "for the shop" }] },
	{ id: "itemdatabase1", title: "Database", category: "LOGIN", vault: AGENTS, fields: [hidden("password", "password", "first-fake"), hidden("readonly", "read only", "second-fake")] },
	{ id: "itemdoubleone", title: "Mail", category: "LOGIN", vault: AGENTS, fields: [hidden("password", "password", "mail-one-fake")] },
	{ id: "itemdoubletwo", title: "Mail", category: "LOGIN", vault: WEBSITE, fields: [hidden("password", "password", "mail-two-fake")] },
	{ id: "itemonetimecd", title: "Registry code", category: "LOGIN", vault: WEBSITE, fields: [{ id: "otp", type: "OTP", label: "one-time password", value: "otpauth://x", totp: "123456" }] },
];

export async function fakeOp(folder: string): Promise<string> {
	const file = join(folder, "op");
	const list = ITEMS.map(({ fields: _, ...item }) => item);
	await writeFile(
		file,
		`#!${process.execPath}
const args = process.argv.slice(2);
if (process.env.OP_SERVICE_ACCOUNT_TOKEN !== "good") { console.error("[ERROR] invalid service account token"); process.exit(1); }
if (args[1] === "list") console.log(${JSON.stringify(JSON.stringify(list))});
else {
	const item = ${JSON.stringify(ITEMS)}.find((each) => each.id === args[2] && each.vault.id === args[args.indexOf("--vault") + 1]);
	if (!item) process.exit(1);
	console.log(JSON.stringify(item));
}
`,
	);
	await chmod(file, 0o755);
	return file;
}
