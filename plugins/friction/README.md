# Friction

A page with what keeps getting in the way in your chats. It fills by itself as they work, and you choose what gets fixed.

![Five problems with how often each came up, the first one opened to the chats it came up in](screenshot.webp)

**Friction** in the sidebar opens it, with how many are open; **Open friction** in the command palette too. Open a problem to
see the chats it came up in.

- **Fix** puts it under Queued fixes in [Command](../command), with how often it came up and an example. Nothing starts until
  you launch it there. Without Command the button isn't there.
- **Dismiss** takes it off the list for good.

Both are under **Handled** then, which says how often it came up again since, and has **Put back**. It changes nothing by
itself, and agents get no extra instructions or tools from it.

## What it notices

From calls that failed, without a model (`detect.ts`), once it happened in two chats or three times:

- a command that was blocked, by Guardrails or any other gate
- a command that hung: it ran out of time, or you stopped it after two minutes
- a program that isn't installed, a tool that doesn't exist, or one called the wrong way
- a file that isn't there
- the very same call failing again. One red test is work, not friction

From what you write (`judge.ts`), from the first time:

- you correct the agent, or say again what you had said
- it asks you for something it could have done or found out

From looking back at a task as [Command](../command) cleans it up: what
[Autoretro](https://github.com/patricktree/pi-roam-autoretro) finds wrong, with its proposal. This needs both plugins.

For your messages, Claude Haiku 5.5 reads each message you send an agent, with the end of the answer before it: about 700 tokens, which
is well under a dollar a month at 80 messages a day. It is asked at a provider another plugin brings, such as
[Claude relay](../claude-relay): Pi Roam's own providers don't let a plugin ask for a model the chat isn't using. Without one, the
page says that your messages aren't checked, and the rest works. `FRICTION_MODEL` in Pi's environment names another model.

## Looking back as a task is cleaned up

Clean up stops the task and looks at its worktree: with uncommitted work, or commits on no remote, everything stays as ever.
Then a copy of the chat writes Autoretro's Retrospect, with a shell in that worktree, and each thing it found goes on the list.
Haiku puts one with the same cause as a known problem under that.

The worktree and the chat go once that is over, usually in a few minutes, and after 15 at most. They also go when the look back
fails or finds nothing, or when you clean it up a second time. They stay when somebody writes in the chat meanwhile, or when new
work came into the worktree. The whole report stays under Autoretro's **Retros**.

It runs on the chat's own model and reads the whole chat once more. On Claude Opus 5.6 that is about $1 for a chat of 175,000
tokens and $3 for one of 490,000, less while the prompt is still cached. With a Claude plan it counts against the plan. Turn
off Autoretro to clean up without it.

## What it keeps

For 30 days, in Pi's own store: each problem, and for each time the chat, the time and up to 300 characters of the command,
the error or your message, or up to 1,000 of a proposal, without what looks like a key. Only the Pi's owner can read it, as it quotes from Private chats too.
A chat deleted for good takes its part along.

A chat is read from when it is next open, two weeks back at most.

## Install

It draws with [Primitives](https://github.com/jal-co/pi-roam-primitives), so install that first.

```sh
pi-roam plugin install "$PWD/plugins/friction"
```
