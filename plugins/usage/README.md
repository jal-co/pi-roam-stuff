# Usage

A page with the tokens and the cost of the last 7 or 30 days by provider, model, type and day, and how much of the input came
from the prompt cache.

![Tokens of the last 7 days by provider, by type and from the prompt cache](screenshot.webp)

**Usage** in the sidebar opens it, where a chat would be; **Open usage** in the command palette too. **Cost** draws the page by
cost instead of tokens. Press a day to see only that day, and a model for what it read and wrote. The owner of the Pi also sees requests that paid again for a prompt that should
still have been cached.

With [Subscriptions](../subscriptions) installed, the page ends with what each plan has left.

## Install

It draws with [Primitives](https://github.com/jal-co/pi-roam-primitives), so install that first.

```sh
pi-roam plugin install "$PWD/plugins/usage"
```

## What it keeps

Counts only: tokens, estimated cost, model, session and time, for 30 days, in `usage/ledger.sqlite` in Pi's data folder. No
messages, and nothing leaves the machine. Someone signed in sees the totals. The numbers of one session need read access to
it.

## For agents

`jalco__usage__ledger__read`, with `sessionOnly: true` for its own session.

## Where it comes from

A changed copy of Usage by [Rui Carmo](https://github.com/rcarmo/pi-roam-plugins), version 0.1.5. The counting is his. The
page is new, made with [Primitives](https://github.com/jal-co/pi-roam-primitives), and laid out like [T3 Code](https://github.com/pingdotgg/t3code)'s usage page. His can also share totals between machines through his Telemetry plugin: this copy
can't. Don't run both: they write the same file.
