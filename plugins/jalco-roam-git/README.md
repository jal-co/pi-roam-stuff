# Roam Git

Your GitHub pull requests, on a page of their own and beside the chat that works on one. Read the checks, reviews,
threads and diffs; comment, review and merge there. Watch one, and the agent gets a message when something changes.

![The list of pull requests, and one of them with its reviewers, checks and comments](screenshot.webp)

> A fork of [GitHub](https://github.com/PepijnSenders/pi-roam-plugins/tree/main/github) by Pepijn Senders, with a pull
> request view after [T3 Code](https://github.com/pingdotgg/t3code)'s. Both are MIT, see `LICENSE`.

It takes the place of the GitHub plugin (`atlas.github`): uninstall that one first. The watches and remembered pull
requests are kept under its name, so they carry over, and with both on each watch would be told twice.

## What it adds

- **Pull requests**, a row in the sidebar: open, merged or closed ones, the ones you opened and those whose review is asked of you, with what
  each waits on (failing checks, conflicts, changes requested, a review). Pick one to see it beside the list.
- **A pull request**, there and in a session's Pull request pane:
  - *Summary*: the reviewers with their verdicts, apps too, whether it can merge, the description, the checks with who
    ran them, and every comment and thread.
  - *Timeline*: all of it in order, with the commits.
  - *Code*: the diff in one column or side by side, files you ticked as viewed, and the threads on their lines. Press a
    line's number to comment on it (with Shift, on the lines between); it waits until you submit the review.
- **What you can do**: comment, reply, resolve, approve, request changes, merge, auto-merge, update the branch, mark it
  ready or a draft, close and reopen. Merging, approving and closing ask for a second press, and GitHub refuses a merge
  or a review if commits came after what you saw.

  Only an admin of this Pi sees the page and acts, as whoever `gh` is signed in as on this device. An agent can do none
  of it. Everyone else gets the pane's short read: state, checks, reviews and open threads, by the session's machine.
- **Watch / Stop watching** in the pane, for an open pull request: the agent in the pane's conversation gets a message
  when it changes (below). The pane says when it is watched, when its reads keep failing, and when it stopped waking
  the agent for comments.
- **Chip** `#123` with one mark for the checks (failing, running, passing). It opens the pane. It shows in the footer of a
  session's composer, and in a session's header where another app places the session (the coding app's own session
  screen draws no header items).

## Finding a session by its pull request

In the command menu (Cmd+K), type a pull request's number (`6091` or `#6091`; the start of a number also matches), or
words of its title, its branch or its repository. Each match is a row `#6091 Title`, with the session's name, the
repository and the state (when not open) beside it, and the checks' mark (failing, running, passing) as its icon. It is
ranked with the menu's other matches; picking it opens the session (not its Pull request pane: the menu has no
supported way to open a session's side pane).

The menu finds only what the server remembers reading: each read of the pane or the chip, and each watch, keeps the
pull request where the session works (one row per session, machine and folder: repository, number, title, branch,
state, checks, address, when read). **A session shows up once its pane or chip has read its pull request**, that is once
it was opened with this plugin on; a find asks GitHub nothing, so a row is as fresh as the last read (a watch refreshes
it each minute). A read saying the branch has no pull request drops the row; a session removed for good loses its rows.
You get a row only for a session you may read (Read on its agent), checked at every find; at most 20 rows, queries of
at most 200 characters. The rows are menu rows only: `@` in the composer does not offer them.

## Watching

A watch is one pull request in one session, told to one conversation. While any watch exists, the server looks once a
minute at each watch, one at a time (`gh pr view <n>` and one `gh api graphql` on the watch's machine). After 3 failed
reads in a row it looks every 5 minutes until a read succeeds (the pane says so; the agent is not told). With no watch,
nothing runs.

Where GitHub sends events, it also looks within seconds of one: beside the looks, `gh event listen` runs on the watch's
machine for each watched pull request, and hears a finished check suite, a review, a push, a conflict, a merge or a
close. An event only brings the next look forward, so a repeated one tells nothing twice. Comments, a branch that fell
behind and missed events wait for the look each minute, and so does everything while a new watch's listener has not
started yet (within a minute). Events need a gh with `gh event` (a preview, there in 2.106), an account GitHub enabled
for it, and a pull request on github.com. Without them, or once the account's limited subscriptions are used up, the
looks each minute go on alone and listening is tried again every 30 minutes. A watch that ends gives its subscription
back.

Compared with the last look, the agent gets one message per session and look when:

- a check failed (the failed checks with links);
- all checks finished and passed, or finished with some failed (once per head commit);
- a new review, review thread, reply or comment arrived (author, file:line, the first 200 characters, a link): not
  those there when the watch started, not those by gh's own signed-in user (the agent's own), not in resolved threads;
- the pull request got merge conflicts, or its branch fell behind its base;
- the pull request was merged or closed: one last message, then the watch ends.

Every message ends with the same instructions: handle each item, don't start another watch for the same pull request,
end the turn, unwatch before handing the work back. After 10 wakes in a row with only reviews and comments, the watch
stops waking for those (the pane says so); other news still comes. A session whose work ended refuses the message: its
watches end. Each delivery carries a request id made from its news, so a retry is placed once.

Watches are kept in the plugin's store (version 1) and survive a restart. The remembered pull requests (see above) are
kept in a table of their own (version 1).

## For agents

Tools in `jalco__roam_git__tools` (each with a switch under Settings → Agent tools → Roam Git):

- `watch({ number? })`: watch the pull request of the branch where the conversation works, or `number` of its
  repository. Then finish what you can and end your turn; a message comes when something changes.
- `unwatch({ number? })`: stop watching `number`, or every pull request this conversation watches.
- `watches({})`: the session's watches.

Agents still use `gh` through their shell for anything else.

## Where the data comes from

The `gh` command on the session's machine (This device or an SSH host). gh uses the GitHub sign-in of the machine's
account; Pi stores no token. A person who may read the machine at the session (Use, or Read inside the session's
folders) sees what that sign-in can see of the repository; an agent needs Work there. A watch is checked so when it
starts; the server then reads it on its own, as the server.

A find (`PullRequestFinder`) reads none of that: only the server's memory of earlier reads, for people with Read on
the session. Its rows hold what the reader's gh saw (title, branch, state), so a person with Read on a session sees its
pull request's title and branch even without reach of its machine; its transcript usually says as much.

Each case without a pull request has its own line: gh not installed, gh not signed in (run `gh auth login` in a
terminal on that machine), the folder is not a git repository, no GitHub remote, no pull request for the branch.
