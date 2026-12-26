// Keeps a secret out of a command's streamed output.

/** Replaces `secret` in streamed output with a placeholder, keeping a suffix so a value split across chunks is caught. */
export function redactorFor(secret: string) {
	const placeholder = "••••••";
	let pending = "";
	const emit = (text: string, last: boolean): string => {
		const data = pending + text;
		pending = "";
		let out = "";
		let at = 0;
		for (;;) {
			const found = data.indexOf(secret, at);
			if (found === -1) break;
			out += data.slice(at, found) + placeholder;
			at = found + secret.length;
		}
		const rest = data.slice(at);
		if (last) return out + rest;
		// Keep the longest suffix of `rest` that could start a secret split across the next chunk.
		let keep = 0;
		for (let size = Math.min(secret.length - 1, rest.length); size > 0; size--) {
			if (secret.startsWith(rest.slice(rest.length - size))) {
				keep = size;
				break;
			}
		}
		if (keep === 0) return out + rest;
		pending = rest.slice(rest.length - keep);
		return out + rest.slice(0, rest.length - keep);
	};
	return { push: (text: string) => emit(text, false), flush: () => emit("", true) };
}
