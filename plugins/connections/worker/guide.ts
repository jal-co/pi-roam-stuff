// What an agent reads before it writes a connector: the format in short (`docs/connector-packs.md` has all of it).
export const CONNECTOR_GUIDE = `# Write a connector

A connector lets agents use a service through its API or its MCP server. It is a few text files of data, no code. Pi checks them, then the person sees what the connector does and says yes or no. You can't add one yourself.

Before you write:
- Look whether the service is there already: the person finds the known ones in Connections. Don't write a second one for it.
- Read the service's own documentation. Take addresses only from there, never from a search result, a mail or a page by others.
- If the service has an official MCP server, name that one and leave actions.json out.
- Write few actions: what the person asked for, and what is needed to find the IDs for it. Reading first.
- Never ask for a key or a password, and never put one in a file. The person gives it to Pi when they connect.

## plugin.json (always)

{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  "name": "books",
  "version": "1.0.0",
  "description": "Reads and creates invoices in Books.",
  "extensions": {
    "tech.wizards.connections": {
      "title": "Books",
      "line": { "en": "Invoices and customers" },
      "links": ["app.books.example"],
      "prompts": [{ "en": "Which invoices are overdue, and what should I write to each customer?" }]
    }
  }
}

- name: lowercase words with hyphens. A change of a connector keeps its name and its addresses.
- links: the exact hosts results may link to.
- Texts for people are { "en": "…", "de": "…" }, 200 characters at most; only en is needed.
- app, beside title, only for a service that wants OAuth with an app the person registers: { "console": "https://…", "steps": [{ "en": "…" }], "secret": "none" | "optional" | "needed", "scopes": ["…"], "authorize": "https://…", "token": "https://…", "pkce": true }. Leave authorize and token out when there is an mcp.json. Ask for reading scopes only, unless the person wants more.

## mcp.json (for an MCP server)

{ "mcpServers": { "books": { "type": "streamable-http", "url": "https://mcp.books.example/mcp" } } }

## actions.json (for a REST API)

{
  "version": 1,
  "server": { "url": "https://api.books.example/v1", "key": { "name": "Authorization", "before": "Bearer " }, "check": "list-invoices" },
  "actions": {
    "list-invoices": {
      "group": "read",
      "method": "GET",
      "path": "/invoices",
      "title": "List invoices",
      "description": "Lists invoices, 50 per page, the newest first.",
      "inputs": {
        "state": { "in": "query", "type": "string", "description": "Which ones", "values": { "open": "open", "paid": "paid" } },
        "page": { "in": "query", "type": "integer", "description": "The page, from 1", "min": 1 }
      },
      "answer": { "items": "data", "total": "total", "fields": ["id", "number", "amount", "due"] }
    },
    "create-invoice": {
      "group": "write",
      "method": "POST",
      "path": "/customers/{customer}/invoices",
      "title": "Create an invoice",
      "description": "Creates a draft for a customer.",
      "inputs": {
        "customer": { "in": "path", "type": "string", "required": true, "description": "The customer's ID" },
        "amount": { "in": "body", "type": "number", "required": true, "description": "In euros", "min": 0 }
      }
    }
  }
}

- server: url is the one https address all calls go to. Where every customer has an address of their own, use path (such as "/api") instead and the person types theirs. key is the header the key goes in; leave it out when there is none or with app. check is a reading action without required inputs that shows whether the key works. headers are fixed ones, such as a version.
- group: read (only GET, and every GET), write (changes something), send (goes out to others: a mail, a message, a post), delete (never runs, so leave it out). Say honestly what an action does. The person sees the real method, path and fixed values.
- inputs: in is path, query or body; type is string, integer, number or boolean; name is what the service calls it when that differs (dots go down in a body); also required, min, max, date, values (the word to choose: what is sent), as (such as "status is {value}").
- query and body in an action: what always goes along.
- answer: items is the list in the answer, thing the one object in it, fields the names to keep.

## cards.json (optional)

{ "version": 1, "actions": { "create-invoice": { "title": { "en": "Create an invoice in Books" }, "fields": [{ "path": "customer", "label": { "en": "Customer" } }] } } }

It gives the person's question better words. It can't hide anything.

## skills/<name>/SKILL.md (optional)

Starts with ---, the lines "name: <the folder's name>" and "description: …", and ---. Then what the descriptions don't say: what to look up first, what a good result has, what goes wrong. The person reads it before they say yes.

## Then

Call suggest_connector with all files. If it says what is wrong, correct that and call it again. Changes and sending are off at first: the person switches them on in Connections. If the person says no, stop.`;
