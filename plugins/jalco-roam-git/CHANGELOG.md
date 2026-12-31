## [1.1.0]

- The page lists the pull requests you opened, and those whose review is asked of you by name. The ones you only took part in, or that a team of yours is asked for, are gone.
- Its row in the sidebar comes before Command's.
- It asks for the kit, the coding app and things, which it uses, and draws rows, badges, folds and errors with the kit.
- GitHub's logo marks the page, the pane and the settings.
- Long names and the buttons stay on a narrow screen.

## [1.0.0]

- A fork of GitHub 0.5.0, as Roam Git. It takes that plugin's place, and its watches carry over.
- Pull requests, a page of your open, merged and closed ones by why they are yours to look at.
- A pull request shows whole there and beside a chat: Summary, Timeline and Code, with check states and the pictures of
  the people and apps that reviewed it.
- Comment, reply, resolve, review with comments on lines, merge and more, for an admin of this Pi.
- It draws with the [Primitives](https://github.com/jal-co/pi-roam-primitives) plugin, which has to be installed first, in place of Components. The theme you
  pick styles it.
- Its remarks and threads are Primitives parts too, so a theme reaches them.
- The agents' tools are `jalco__roam_git__tools`.

The versions below are GitHub's.

## [0.5.0]

- A watch hears of finished checks, reviews, pushes, conflicts, merges and closes within seconds, through
  `gh event listen` on the session's machine. It still looks each minute, for what GitHub sends no event for and where
  gh, the account or the host has no events.

## [0.4.0]

- In jal-co/pi-roam-stuff from here on, on the published Pi Roam 1.10 packages.
- The pane, the chip and Watch are drawn with shadcn/ui.

## [0.3.1]

- A `gh` command that hangs is stopped after 20 seconds. Before, the limit was given in the wrong unit and was hours.

## [0.3.0]

### Added

- Find a session by its pull request in the command menu (Cmd+K): type its number (`6091`, `#6091`, or the number's
  start), or words of its title, branch or repository, and pick the row `#6091 Title` to open the session. Rows are
  ranked with the menu's other matches, show the session's name, the repository, a state other than open and the
  checks' mark. Only sessions the person may read, checked at each find; at most 20.
- The pull request memory (table version 1): each read of the pane or the chip, and each watch of the branch's pull
  request, keeps one row per session, machine and folder; a watch's reads refresh it; a read saying the branch has no
  pull request drops it; a session removed for good loses its rows. A find reads only this memory, never GitHub, so a
  session shows up once its pane or chip has read its pull request.
- `PullRequestFinder` (people only): `find({ query })`.

## [0.2.3]

- The chip stands in the composer's footer, beside the model and the figures, in their size and colour. Before, it
  had a row of its own under the composer.

## [0.2.2]

- The Pull request pane is quieter: a state pill and the branches on one line with Refresh, the title in the text's
  own colour, counts by state, and passed and skipped checks folded behind their count.

## [0.2.1]

- A check that ran more than once on the head commit counts once, with its newest run's state. Before, a failed or
  cancelled run stayed listed as failing beside the re-run that passed, in the pane, the chip and a watch's messages.

## [0.2.0]

### Added

- Watch a pull request: the agent gets one message in its conversation when, since the last look, a check failed,
  all checks finished (passed, or some failed), a new review, review thread or comment arrived (not by gh's own
  signed-in user), the branch got conflicts or fell behind its base, or the pull request was merged or closed (the
  watch then ends). Everything found for a session in one look is one message, ending with what to do next.
- Agent tools `atlas__github__tools__watch`, `__unwatch` and `__watches`, each with its switch under Settings → Agent
  tools → GitHub.
- **Watch** / **Stop watching** in the Pull request pane, with the watch's notes: reads failing (then every 5 minutes),
  or no more wakes for comments after 10 comment-only wakes in a row.
- The watch store (version 1): one row per watch, with what it saw last; watches survive a restart.

### Changed

- `PullRequest` is version 2 (watches); agents present in the session may call it too (the machine rule: Work).
- The details query also reads ids, threads' newest replies, conversation comments and gh's signed-in login.

## [0.1.0]

### Added

- Pull request pane in a coding session: state, branches, mergeability, review decision, checks, reviews and
  unresolved review threads, read with `gh` on the session's machine.
- Chip with the pull request's number and its checks' state, opening the pane.
