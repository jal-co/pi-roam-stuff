---
name: entra-people
description: How to look up colleagues, managers, teams and groups in the company's directory at Microsoft. Use before asking who someone is, who is responsible, or who is in a team.
---

# Looking people up

Entra ID is what Active Directory is called today. Pi only reads there. It can't add, change or remove anybody.

- `search_people` finds by name or address, from the start of a word. For a job or a department, find the team or a person you know from there and go on with `list_direct_reports` or `list_group_members`: the search doesn't look at jobs.
- Two people with the same name: compare department, office and manager, and ask when it still isn't clear.
- `get_person` adds the manager. `list_person_groups` says where someone is a member.
- `list_my_teams` has the person's own teams, `search_groups` finds others. `kind` says whether it is a team in Microsoft Teams or only a group.
- `guest` is somebody from outside the company, `switchedOff` an account that no longer signs in: mostly somebody who left.
- The directory is only as good as it is kept. When a title or a manager looks old, say so.
- For a mail or an invitation take the `address` from here. Never put one together yourself.
- Give only what the person needs of others' details, such as phone numbers.
