// What GitHub rendered of someone's words, drawn as elements made here: only the tags and attributes named below pass,
// so nothing in it can run, restyle the page or load from anywhere but GitHub's own picture hosts.

import { createElement, Fragment, memo, type ReactNode, useMemo } from "react";
import styles from "./html.module.css";
import { cn } from "./kit/kit.js";

const TAGS: ReadonlySet<string> = new Set(
	"a b blockquote br code dd del details div dl dt em h1 h2 h3 h4 h5 h6 hr i img input ins kbd li ol p pre s samp span strike strong sub summary sup table tbody td th thead tr ul".split(
		" ",
	),
);
/** Dropped with what is in them; any other tag is dropped alone. */
const GONE: ReadonlySet<string> = new Set(
	"script style iframe object embed form button svg math template noscript textarea select title".split(" "),
);
const VOID: ReadonlySet<string> = new Set(["br", "hr", "img", "input"]);
const DEPTH = 100;

/** `value` as a web address (a relative one is GitHub's), or none. */
export function address(value: string | null): string | undefined {
	if (value === null || value === "" || value.startsWith("#")) return undefined;
	const url = URL.parse(value, "https://github.com");
	return url !== null && (url.protocol === "https:" || url.protocol === "http:") ? url.href : undefined;
}

/** Whether the page may load a picture from `url` (what the server's `img-src` lets through). */
export function pictured(url: string | null | undefined): url is string {
	if (url === null || url === undefined) return false;
	const at = URL.parse(url);
	return at?.protocol === "https:" && at.hostname.endsWith(".githubusercontent.com");
}

function propsOf(element: Element, tag: string): Record<string, unknown> | undefined {
	switch (tag) {
		case "a": {
			const href = address(element.getAttribute("href"));
			return href === undefined ? {} : { href, target: "_blank", rel: "noopener noreferrer" };
		}
		case "img": {
			const src = element.getAttribute("src");
			const width = Number.parseInt(element.getAttribute("width") ?? "", 10);
			return pictured(src)
				? { src, alt: element.getAttribute("alt") ?? "", loading: "lazy", ...(width > 0 ? { width } : {}) }
				: undefined;
		}
		case "input":
			return element.getAttribute("type") === "checkbox"
				? {
						type: "checkbox",
						checked: element.hasAttribute("checked"),
						disabled: true,
						readOnly: true,
						"aria-label": element.hasAttribute("checked") ? "Done" : "Not done",
					}
				: undefined;
		case "details":
			return element.hasAttribute("open") ? { open: true } : {};
		case "ol": {
			const start = Number.parseInt(element.getAttribute("start") ?? "", 10);
			return Number.isNaN(start) ? {} : { start };
		}
		case "td":
		case "th": {
			const span = Number.parseInt(element.getAttribute("colspan") ?? "", 10);
			return span > 1 && span < 100 ? { colSpan: span } : {};
		}
		default:
			return {};
	}
}

function drawn(node: Node, depth: number): ReactNode {
	if (node.nodeType === 3) return node.nodeValue;
	if (node.nodeType !== 1 || depth > DEPTH) return null;
	const element = node as Element;
	const tag = element.localName;
	if (GONE.has(tag)) return null;
	const inner = () =>
		[...element.childNodes].map((child, at) => <Fragment key={at}>{drawn(child, depth + 1)}</Fragment>);
	if (!TAGS.has(tag)) return inner();
	const props = propsOf(element, tag);
	if (props === undefined) return tag === "img" ? element.getAttribute("alt") : null;
	return VOID.has(tag) ? createElement(tag, props) : createElement(tag, props, inner());
}

/** `html`, GitHub's rendering of a description or a comment. */
export const Html = memo(function Html({
	html,
	className,
}: {
	readonly html: string;
	readonly className?: string | undefined;
}) {
	const body = useMemo(() => drawn(new DOMParser().parseFromString(html, "text/html").body, 0), [html]);
	return (
		<div className={cn(styles.html, className)} data-selectable="">
			{body}
		</div>
	);
});

/** The start of `html` in plain words. */
export function plain(html: string): string {
	return (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 300);
}
