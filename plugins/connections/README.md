# Connections

Your sign-ins to Gmail, Google Drive, Outlook, Notion, Slack, Executor and other services, for Pi's agents, on a page of
their own. Each account is yours alone unless you share it, and you decide what agents may do with it.

![The Connections page, with the services you can add](screenshot.webp)

> A fork of [Connections](https://github.com/matthias/pi-roam-connections) by Matthias Platzer, MIT, see `LICENSE`. The
> sign-ins, the rules and the services are his; the page and the cards are redrawn with [Primitives](https://github.com/jal-co/pi-roam-primitives).

It takes the place of his plugin (`wizards.connections`): uninstall that one first. The accounts, their rules and the log are
kept under its name, so they carry over, and two plugins can't serve the same names.

It needs Pi Roam 1.11 or newer. Like any plugin with server code, it runs with access to all of your Pi's data.

## Connect and find

While nothing is connected, press **Connect Accounts & Services** under a new chat. Later, press **Connections** in the sidebar, or Cmd+K and type a service or an address to see where it is connected. You can also ask your agent in a chat, such as "Connect GitHub": it shows a card with the button.


## Services

| Service | What agents can do | At first |
| --- | --- | --- |
| **Gmail** | Search and read mail, write drafts, send | Reading and drafts allowed, sending off |
| **Google Drive** | Search and read files | Allowed |
| **Google Calendar** | Find events and free times, create and change events, answer invitations | Reading allowed, changes ask first |
| **Google Docs** | Read and edit documents | Reading allowed, changes ask first |
| **Google Sheets** | Read and edit spreadsheets | Reading allowed, changes ask first |
| **Google Slides** | Read and edit presentations | Reading allowed, changes ask first |
| **Google Tasks** | Read, create, change and complete tasks | Reading allowed, changes ask first |
| **Google Contacts** | Look people up | Allowed |
| **Google Chat** | Search and read messages, write messages | Reading allowed, writing off |
| **Outlook** | Search and read mail and attachments, write drafts, send | Reading and drafts allowed, sending off |
| **Outlook Calendar** | Find events and free times, create and change events, answer invitations | Reading allowed, changes ask first |
| **OneDrive** | Search and read files | Allowed |
| **Microsoft Entra ID** | Look up people, teams and groups of your company, in what used to be called Active Directory | Allowed |
| **Notion** | Search, read, write and change pages | Asks first |
| **GitHub** | Read code, issues and pull requests, write issues, comments, files and pull requests, merge | Asks first |
| **GitLab** | Read projects, issues, merge requests and pipelines, write and change them | Asks first |
| **Cloudflare** | Look at domains, DNS, Workers, Pages and storage, and change them if you allow that at Cloudflare | Asks first, each time for code |
| **Executor** | Use the apps you connected at Executor, such as an issue tracker or a database | Asks first, each time for code and general tools |
| **Figma** | Read files, comments and versions, make pictures of frames, write comments | Asks first |
| **gSales** | Read customers, offers, invoices, contracts and articles | Asks first |
| **Slack** | Search and read messages, files and canvases, write messages and canvases | Asks first |
| **HubSpot** | Search and read contacts, companies, deals and campaigns, change them | Asks first |
| **Asana** | Search and read tasks, projects and goals, create and change them | Asks first |
| **X** | Search and read posts, publish a post | Reading asks first, posting off |
| **LinkedIn** | Publish a post on your own profile | Posting off |

Also listed, with a sign-in on their own page: Linear, Canva, monday.com, Atlassian (Jira and Confluence), ClickUp, Todoist, Airtable, Calendly, Fireflies, Stripe, Mollie, Webflow, Brevo, Trello, Typeform, Miro, Attio and Granola.

Any other service with a public MCP server can be added by search or by its address.

## Who may use an account, and who says yes

- **Only me**: agents use the account only in chats that are yours alone, and only you answer their questions.
- **Share with the team**: agents use it in every chat of the place you share it with. Editors and Admins there answer.
- Where a rule says **Ask first**, Pi shows what will go out, field by field, and waits. **Allow once** counts for that one call.
- Sending mail and writing in Chat are off until a person switches them on. Then a person sees every message whole before it goes out.
- Changes in Calendar, Docs, Sheets, Slides and Tasks always ask first.

## More

- [Connect your first account](https://github.com/matthias/pi-roam-connections#connect)
- [Personal and shared](https://github.com/matthias/pi-roam-connections#personal-and-shared)
- [The confirm dialog](https://github.com/matthias/pi-roam-connections#the-confirm-dialog)
- [What this doesn't protect](https://github.com/matthias/pi-roam-connections#what-this-doesnt-protect)
- [Add a service](https://github.com/matthias/pi-roam-connections#add-a-service)
- [Use it from another plugin](https://github.com/matthias/pi-roam-connections#for-other-plugins)
- [Write a connector pack](https://github.com/matthias/pi-roam-connections/blob/main/docs/connector-packs.md)
- [Report a problem](https://github.com/matthias/pi-roam-connections/issues)

[Executor](https://executor.sh) is made by Rhys Sullivan ([@RhysSullivan](https://x.com/RhysSullivan) on X) and [open source](https://github.com/UsefulSoftwareCo/executor).

MIT. Parts are adapted from howaboua-agent-stuff, see [THIRD-PARTY-NOTICES](https://github.com/matthias/pi-roam-connections/blob/main/THIRD-PARTY-NOTICES). The logos and names of the services belong to their owners.
