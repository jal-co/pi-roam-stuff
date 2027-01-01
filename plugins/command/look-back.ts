// A look back at a chat as it is cleaned up: Command, which cleans up, asks Friction, which keeps what was found. Both have
// this file, as two plugins share no code, and each works without the other.
import { bool, int, method, obj, plugin, SessionId } from "@earendil-works/pi-roam/v1";

/** It checks no caller: only code on the server reaches it. */
export const LookBack = plugin("jalco.friction").local("look-back", {
	version: 1,
	params: {},
	members: {
		/** Has the chat looked back at; whether that began. Its chat must stay until it is `over`. */
		start: method(obj({ session: SessionId }), bool()),
		/** Whether the look back begun after `since` ended, with a report or without; what it found is on the list then. */
		over: method(obj({ session: SessionId, since: int({ min: 0 }) }), bool()),
	},
});
