# 1Password

Agents use what is in your 1Password without seeing it. An agent names an item, you allow it once, for the chat or
always, and the value goes straight into the command you read before you said yes.

![The Secrets page, with a switch for what agents may use without asking](screenshot.webp)

## Set up

1. Install [Primitives](https://github.com/jal-co/pi-roam-primitives), [1Password's `op`](https://developer.1password.com/docs/cli/get-started/) on the machine
   Pi runs on, then this plugin: `pi-roam plugin install "$PWD/plugins/onepassword"`.
2. Make a [service account](https://developer.1password.com/docs/service-accounts/get-started/) and choose which vaults
   it can read. It can't read your Personal vault.
3. Open **Secrets** in the sidebar and paste its token. It is kept in Pi's vault. A server started with
   `OP_SERVICE_ACCOUNT_TOKEN` is signed in already.

## Secrets

The page lists your items by name, for the Pi's owner only, and never shows a value.

- It opens in the coding app, where a chat would be.
- Items are grouped by their category in 1Password. Search looks through all groups.
- **Without asking**: agents use this item without a question. Always, on the question, turns it on.
- **Agents ask first** refuses `op read`, `op item get`, `op run` and `op inject` in an agent's own commands, so the
  question can't be skipped by habit. It is no wall: an agent that can run commands as you can reach what you can.
- With [Roam Secrets](../roam-secrets) installed, what you typed in for agents is listed here too, and its own sidebar
  entry goes.

A one-time yes covers one run of that exact command, within an hour. It is used up only when the values were read.

## Tools

- `jalco__onepassword__item__search({ query })` finds items by name.
- `jalco__onepassword__item__fields({ item })` names an item's fields.
- `jalco__onepassword__item__run({ secrets: [{ item, field?, env }], command, reason })` runs a command with the values in
  its environment. A value the command prints comes back as `••••••`.

## For other plugins

`pick-secret.ts` is a button that chooses an item and answers its reference (`op://vault/item/field`), and
`read-secret.ts` lets [Command](../command)'s server read one. Command's Linear key is set with them.
