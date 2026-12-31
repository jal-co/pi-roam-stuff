# Plugin spec

Version 0.3, checked against Pi Roam 1.12.0. It covers the plugins of this repository, which don't all
meet it yet. All of them draw with the shared parts.

People run many plugins on one page, from people who never spoke to each other. This spec holds only what makes them clash
there. How to build a plugin well is in the skills on [its architecture](../skills/pi-roam-plugin-architecture/SKILL.md),
[its interface](../skills/pi-roam-plugin-ui/SKILL.md) and [the shared parts](https://github.com/jal-co/pi-roam-primitives/blob/main/skills/pi-roam-primitives/SKILL.md).

## Who owns what

| Layer | Decides | Written as |
| --- | --- | --- |
| [Primitives](https://github.com/jal-co/pi-roam-primitives) | how each shared part behaves, what it is called, and a plain Pi Roam look | `@layer primitives.base` |
| the person's theme | how those parts look, in every plugin at once | `@layer primitives.theme` |
| a plugin | what is on the screen and where it stands | its own classes, in no layer |

Each one wins over the one above it. A plugin that uses the parts and gives them no look follows any theme.

## Must

Break one of these and another plugin, or the person, pays for it.

| | A plugin | Otherwise |
| --- | --- | --- |
| **M1** | takes its colours and fonts from Pi Roam's `--semantic-*` tokens. A brand's own mark may keep its colours | it is unreadable in someone's theme |
| **M2** | styles only what it draws | it changes other plugins, and breaks when Pi Roam does |
| **M3** | keeps a person's settings in a Pi Roam `preference`, so they show in Pi's Settings | each plugin hides them somewhere else |
| **M4** | closes its dialogs and menus on Back, and stays on the page | Back leaves, and typed words are lost |
| **M5** | returns the focus to what opened a dialog or menu | the keyboard starts over at the top of the page |
| **M6** | registers its shortcuts as commands | two plugins take the same key, and nobody can change it |
| **M7** | works at 390 px wide, by touch and without hover, with targets of 44 px | it can't be used on a phone |
| **M8** | gives stored data a version, and migrates it when its shape changes | an update loses data, or the plugin won't load |
| **M9** | checks access on the server, and keeps secrets out of tables, logs and the page | hiding a button was the only lock |
| **M10** | lists in `requires` each plugin it can't work without, and works while any other is missing | turning one plugin off breaks a second |

## Should

Skip one of these with a reason.

| | A plugin | Because |
| --- | --- | --- |
| **S1** | draws its controls, fields, lists and messages with the [Primitives](https://github.com/jal-co/pi-roam-primitives), and gives them only a place and a width | M4, M5 and M7 come with them, and the person's theme reaches them |
| **S2** | shows loading, empty, refused and failed as four different things | "Nothing here" during a load is wrong, and people act on it |
| **S3** | says when a number was read, once it can be old | an old number looks like a new one |
| **S4** | shows what it will send, and to whom, before it sends | what leaves can't be taken back |
| **S5** | lets a place switch its agent tools off without turning off the plugin | tools cost every agent some of its prompt |

## Free

Layout, icons, density, motion, words, personality, and whether to use the shared parts at all. Two plugins that follow this
spec may look nothing alike. A rule about taste doesn't belong here.

## For a theme

[Writing a theme](https://github.com/jal-co/pi-roam-primitives/blob/main/docs/themes.md) is the guide. What it must keep to:

- Write in `@layer primitives.theme`, and start the sheet with `@layer primitives.base, primitives.theme;`.
- Find a part by `data-primitive` and what it says of itself (`data-variant`, `data-state`), never by a plugin's classes.
- Leave where a dialog or menu stands alone. Sizes may go down: by touch the parts stay 44 px, and people who asked for less
  motion get none.

## Changing it

A new *must* needs a real case where two plugins clashed, or where someone lost work. Move it to *should* when the clash can't
happen any more, for example because Pi Roam prevents it.

Nothing checks these rules yet. M2, M6, M8 and M10 are the ones a script could read from the code.
