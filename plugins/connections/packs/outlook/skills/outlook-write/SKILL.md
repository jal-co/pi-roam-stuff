---
name: outlook-write
description: How to write mails and replies in the person's own tone, as drafts or to send. Use before creating a draft or sending a mail with Outlook.
---

# Writing mail

## Before you write

1. For a reply, read the whole conversation with `get_conversation`. Answer every question in the last mail, or say in the chat which one you can't.
2. For the tone, look at one or two mails the person sent to the same people: `search_messages` with `folderId` `sentitems` and `to:maria@example.com`. Take over greeting, closing, Du or Sie, length and language.
3. Prices, dates and promises must come from the person or from something you read. Leave a gap in [brackets] for what is missing, and name it in the chat.

## The mail

- The point first: what you want or what the answer is. Then the reasons, then one clear next step with a date.
- One subject per mail. A subject line one finds again: "Offer for the Brook & Sons website, version 2".
- Plain text: no Markdown signs.
- Outlook doesn't add the person's signature. End with the closing and name they use.
- Check the recipients against the conversation. Never guess an address: search for one, or ask. Say it when you leave somebody out or add somebody.

## Draft or send

- A draft is the normal way: `create_draft`, for a reply with `replyToMessageId` of the mail you answer. It keeps the old mails below. Say that it is in Outlook under Drafts. Pi can't change or delete a draft: for a new version make a new one and say which one is old.
- `send_message` only when the person wants the mail to go out and the tool is there. The person sees the mail and says yes to it.
- To send an answer, give `replyThreadId` with the `conversationId`, all recipients and the conversation's subject, not a draft: a draft with old mails below often has formatting Pi can't show the person, and then it isn't sent.
- One call is one mail. If it isn't clear whether it went out, don't send again: the person looks under Sent.
