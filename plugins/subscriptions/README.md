# Subscriptions

How much of each model provider's plan or credit is used, and whether it lasts until it starts over.

<img src="screenshot.webp" alt="One account's limits, opened from the row of logos in the sidebar" width="332">

- **In the sidebar**: a row of the accounts' logos. The circle around each fills with its fullest limit, turns yellow when
  that would run out before it starts over, and red when it is reached. Hover for its limits, press for the rest.
- **Folded sidebar, or row hidden**: a ring in the sidebar's foot, for the provider of the chat you are in.
- **On the [Usage](../usage) page**, with that plugin installed: every account at once. The chart button in the popover goes
  there.
- **Your preferences > Preferences** hides the row.

The tick on a bar is where even use would stand by now.

It knows GitHub Copilot, Anthropic, OpenAI Codex, OpenCode Go, Radius, xAI, OpenRouter, DeepSeek and Moonshot AI. OpenAI's
ChatGPT sign-in can't be read, so it links to ChatGPT's own usage page. Only an owner of the Pi sees any of it.

## When a Claude account hits its limit

With several Anthropic sign-ins, a chat can go on with another one. Press an account's logo and turn on **Move chats here at
a limit**. Do that only for an account with usage credits off: a request can't be stopped from costing money once it is sent.
An account that Anthropic says has extra usage on is never used, whatever its switch says.

The chat takes the account with the most room that has the same model, and stays there. An account that refused a request is
passed over for five minutes. When none is left, Pi shows the limit as before.

## How it works

The server asks each provider with the sign-in Pi already has, at that provider's own address, and sends the page only the
numbers. Agents have `jalco__subscriptions__status` for the providers their session may use.

## Where it comes from

A changed copy of Subscriptions by [Rui Carmo](https://github.com/rcarmo/pi-roam-plugins), version 0.1.8. What asks the
providers is his. What it looks like is new, made with [Primitives](https://github.com/jal-co/pi-roam-primitives). Don't run both: they would show the same limits
twice.
