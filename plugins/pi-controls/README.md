# Pi controls

Pi's own switches, checkboxes, choices, fields, search, errors and confirmations, drawn with the shadcn/ui components of
[Primitives](https://github.com/jal-co/pi-roam-primitives). They change in Settings and in every plugin you install that uses them.

![Pi's Preferences with the redrawn choices](screenshot.webp)

No plugin is edited for this. Pi Roam lets one plugin replace a control it lends to all, so the others keep updating as before.
What a plugin draws itself, without Pi's controls, stays as it is.

The rows around the controls stay Pi's, for the lists to line up.

## Install

```sh
pi-roam plugin install git:github.com/jal-co/pi-roam-primitives
pi-roam plugin install "$PWD/plugins/pi-controls"
```

Turn it off on the Plugins page and Pi's own controls are back.
