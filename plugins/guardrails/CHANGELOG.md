# Changelog

## [Unreleased]

- A task may commit without asking in `~/worktrees` too, where Command now makes its worktrees, and still in
  `~/.rex/worktrees`. Only those in a home count.
- It draws with the Components plugin, which has to be installed first.

## [0.1.0]

- First version, after pi-auto-permissions: risky commands are checked against what the person asked for, and wait for a
  yes when they didn't.
- `--no-verify` is refused, and changed files are linted before a push or a pull request.
