/** What the controller reads of a `DataTransfer`. */
export interface Transfer {
	readonly files?: ArrayLike<unknown>;
	readonly items?: ArrayLike<unknown>;
	readonly types?: readonly string[];
	getData?(type: string): string;
}

/**
 * Drops or pastes `data` on `target`, as an event with what the controller reads of a `DataTransfer`: a real one takes
 * neither a file that says it is too large nor items without files. Answers whether the browser's own act goes on.
 */
export function fire(target: Element, type: "dragover" | "drop" | "paste", data: Transfer): boolean {
	const event = new Event(type, { bubbles: true, cancelable: true });
	Object.defineProperty(event, type === "paste" ? "clipboardData" : "dataTransfer", { value: data });
	return target.dispatchEvent(event);
}
