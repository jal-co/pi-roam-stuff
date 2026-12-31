# Hide things

Choose what shows in the **Things** list of Global's Settings, which grows with every plugin you install.

<img src="screenshot.webp" alt="Every entry of the Things list with a switch, five of them off" width="412">

**Choose what shows here** at the end of the list opens every entry with a switch. Turn one off and it leaves the list. Turn
it on, or press **Show all**, and it is back.

Hiding only changes what you see in that list. Nothing is removed or disabled, agents keep what they have, and other people
still see their whole list. Your choice follows you to your other devices. Only an owner of the Pi has the row, as Pi Roam
shows a plugin's rows there to owners alone.

An entry is what the list shows as one row: a thing, or a group such as **Agent tools**. A group hides with all that is in
it, and with what joins it later.

## Install

```sh
pi-roam plugin install git:github.com/jal-co/pi-roam-primitives
pi-roam plugin install "$PWD/plugins/hide-things"
```

Turn it off on the Plugins page and the whole list is back.

## How it works

Pi Roam (1.12) lets a plugin add a row to this list, but not leave one out. So a style rule hides the rows by the
`data-things-*` markers Pi Roam puts on them, all in `hide-css.ts`. If an update renames those markers, the hidden rows show
again and nothing else breaks. `test/page.browser.test.ts` fails then.
