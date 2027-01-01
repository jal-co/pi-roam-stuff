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

For that, Claude Haiku 5.5 reads each message you send an agent, with the end of the answer before it: about 700 tokens, which
is well under a dollar a month at 80 messages a day. It is asked at a provider another plugin brings, such as
[Claude relay](../claude-relay): Pi Roam's own providers don't let a plugin ask for a model the chat isn't using. Without one, the
page says that your messages aren't checked, and the rest works. `FRICTION_MODEL` in Pi's environment names another model.

## What it keeps

For 30 days, in Pi's own store: each problem, and for each time the chat, the time and up to 300 characters of the command,
the error or your message, without what looks like a key. Only the Pi's owner can read it, as it quotes from Private chats too.
A chat deleted for good takes its part along.

A chat is read from when it is next open, two weeks back at most.

## Install

It draws with [Primitives](https://github.com/jal-co/pi-roam-primitives), so install that first.

```sh
pi-roam plugin install "$PWD/plugins/friction"
```

To look back at one whole chat by hand, there is [Autoretro](https://github.com/patricktree/pi-roam-autoretro).
