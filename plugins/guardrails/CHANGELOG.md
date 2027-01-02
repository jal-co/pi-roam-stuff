# Changelog

## [Unreleased]

- A commit sent in one message with another command or edit is refused, and the agent sends it again alone. They ran at the
  same time, so one commit could take in what was staged for another.
- Commands that [Monitor](https://github.com/noahsaso/pi-roam-monitor) runs in the background are checked too. One that
  would run again and again always waits for your yes.
- A command started in another folder than the chat's, in a terminal or a monitor, is checked against that folder. Before,
  a task's permission to commit in its worktree counted there too.
- A shell command an agent runs without a time limit stops after 2 minutes, so a hung test can't hold a chat. A command
  that sets its own `timeout` keeps it.
- A task may commit without asking in `~/worktrees` too, where Command now makes its worktrees, and still in
  `~/.rex/worktrees`. Only those in a home count.
- It draws with the [Primitives](https://github.com/jal-co/pi-roam-primitives) plugin, which has to be installed first, in place of Components. The theme you
  pick styles it.
- Its question is drawn with Primitives too, so a theme reaches them.

## [0.1.0]

- First version, after pi-auto-permissions: risky commands are checked against what the person asked for, and wait for a
  yes when they didn't.
- `--no-verify` is refused, and changed files are linted before a push or a pull request.
