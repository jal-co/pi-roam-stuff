## [Unreleased]

- Long work without a list is no longer blocked. The call runs, and its result asks for the list once.
- It draws with the [Primitives](https://github.com/jal-co/pi-roam-primitives) plugin, which has to be installed first, in place of Components. The theme you
  pick styles it.
- Its card and its steps are Primitives parts too, so a theme reaches them.

## [0.1.0]

A changed copy of [pi-roam-checklist](https://github.com/utsengar/pi-roam-checklist).

### Changed

- The list and its marks are drawn with the Components plugin.
- Work is held back for a list after three rounds of tool calls instead of by the number of calls. Of calls made together, only the first is held.
- A message sent while the agent works, or a subagent's report, doesn't ask for a list again.
- Agents are told to set the list in the same message as their next call.

### Added

- The step under way stays by the message box, and a press opens the whole list.
