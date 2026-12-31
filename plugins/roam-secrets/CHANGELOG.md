## [Unreleased]

- It draws with the [Primitives](https://github.com/jal-co/pi-roam-primitives) plugin, which has to be installed first, in place of Components. The theme you
  pick styles it.
- Back closes the open dialog and keeps the page.
- With the 1Password plugin installed, the saved secrets are listed on its Secrets page, and this one's entry is gone from
  the sidebar.
- Agents are told to use that plugin first.

## [0.2.0]

- In jal-co/pi-roam-stuff from here on, for Pi Roam 1.10.
- The form, the Saved secrets page and its sidebar entry are drawn with shadcn/ui; removing a secret asks in a dialog.
- Agents are told to try 1Password first; the form no longer offers a project.

## [0.1.0]

### Added

- First version: ask for secrets in a blocking dialog, remember them in the conversation, project or globally, with expiry and burn-after-reading, and run commands with redacted output.
- Owner-only saved-secrets page (app and coding-rail entry under AI Quota): lists remembered secret names, scopes, places and lifetimes, and removes them after confirmation, without ever showing values.
- Complete Simplified Chinese texts for the request form and the saved-secrets page.
