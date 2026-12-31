# Checklist

The agent keeps a short list of steps while it works. The whole list is in the chat, and the step it is on stays by the
message box however far the chat has scrolled. Press that line for the list.

![The list in the chat with two of four steps done, and the current step under the message box](screenshot.webp)

A changed copy of [pi-roam-checklist](https://github.com/utsengar/pi-roam-checklist) by Utkarsh Sengar (MIT, `LICENSE`),
drawn with the [Primitives](https://github.com/jal-co/pi-roam-primitives) plugin, which it needs. Use one of the two: with both, an agent gets two list tools.

- One list per session. Only its newest update draws a card; an older one keeps its line among the agent's steps.
- The line by the message box goes once every step is done. A step turns only while the agent works.

## When an agent has no list

A request gets three rounds of tool calls. Without a list, the fourth is held back once, with a note asking for one
(`gate.ts`). The agent sets the list and makes the call again. If it doesn't, everything passes: it is asked once per
request, so nothing gets stuck.

| Case | What happens |
| --- | --- |
| A quick question | Not held within three rounds. Calls made together are one round, and only the first of them is ever held |
| A subagent | Never held, and it can't set the list, which is the main agent's |
| Code mode | A script counts as one call, and what it calls inside is never held. A list set in a script counts |
| A message while the agent works, or a subagent's report | The same work goes on: no second ask |

## Limits

- The ask costs the model one extra turn, when it forgot the list.
- The gate reads the last 1000 entries of a chat. When a request began before those, its work is not held.
- Pi Roam keeps a line for every update of the list among the agent's steps.
