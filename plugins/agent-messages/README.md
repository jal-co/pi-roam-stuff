# Agent messages

Messages between agents, as one line each in the chat instead of a chat bubble of raw text.

![Three messages between agents, each one line in the chat, the one that needs an answer opened](screenshot.webp)

| Line | What it is |
| --- | --- |
| **Ready for review**, **Needs you** | a task's report from [Command](../command) |
| **Ready to merge**, **Merged**, **Closed** | the Command board's pull request news |
| **Task** | a brief Command launched a session with |
| **Request**, **Reply**, **Update** | what the sender's first line says |
| **Message** | anything else |
| **Sent follow-up**, **Reported ready**, **Reported stuck** | what this chat's agent told a task or Command, with an arrow |

Press a line, or Enter on it, for the whole message. Tool calls, code and JSON fold into a row of their own. **Open
chat** goes to the sender's session, **As sent** shows the exact text. What needs you (stuck, or ready to merge) is open
from the start. Three or more in a row fold into one line.

People's messages, subagents' reports and other plugins' news look as they did.

## What agents are told

Agents that can message another session get one instruction (`worker.ts`): start with `Request:`, `Reply:` or
`Update:` and one sentence that says it all, details below, code in fenced blocks. The text stays plain, so an agent
without the plugin reads it too. Nothing is guessed from a message without that line: it shows as **Message**.

## Limits

- Pi Roam lets a plugin replace a message's sender line, not the message. The line draws the message from there and
  hides the bubble around it (`received.tsx`, `messages.css`), so a Pi Roam update that changes how a message is built
  can bring the bubble back. No text is lost then.
- A sent message shows its first 200 characters, all that Pi Roam keeps of a script's calls. **Full message** opens the
  step that has the rest.
- What this chat's agent sends another session directly keeps Pi Roam's own card. A plugin can't replace it.
