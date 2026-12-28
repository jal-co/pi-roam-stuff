# MCP page

One list of every MCP server Pi is connected to and, when [Executor](https://executor.sh) is one of them, the apps behind it.
Those say **via Executor**, with their account, whether that still works, its tools, and how often it was called in the last 7 days.

**MCP servers** in the sidebar opens it, and **Open MCP servers** in the command palette. Press a server for its tools. The
search looks through the tools of all of them, so it also answers which server has a tool. A server of Pi's can be reconnected
there, and **Settings** has its sign-in.

It lists the servers added to Global, not those of one project or session, nor those of an `mcp.json` a session reads.

## Install

It draws with [Primitives](../primitives), so install that first.

```sh
pi-roam plugin install "$PWD/plugins/mcp-servers"
```

## How it reads Executor

Over the connection Pi already has, so it needs no key. A server counts as an Executor by the tools it lists, wherever it is
hosted. The page runs one program there that only reads. Its reads show in Executor's own log as calls of the Executor app,
which the page leaves out. An answer is kept in memory for 5 minutes; **Refresh** asks again.

Only the owner of the Pi sees what is behind Executor. Everyone else sees the servers they may read.

What is wrong with an account is what Executor found when it last checked it. Fix it in Executor.
