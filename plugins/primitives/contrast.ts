// How well words read on what is under them, by WCAG 2's ratio. The browser does the mixing: a colour can be written in any
// space and let what is under it through, so each is painted over the last on one pixel and read back.

/** The pairs of Pi Roam's own colour tokens that words, and the focus ring, stand in. The first is on top. */
export const PAIRS = [
	["text-primary", "background-canvas"],
	["text-primary", "background-surface"],
	["text-secondary", "background-canvas"],
	["text-secondary", "background-surface"],
	["text-link", "background-surface"],
	["text-negative", "background-surface"],
	["text-on-primary-fill", "background-fill-primary"],
	["text-on-primary-fill", "background-fill-primary-negative"],
	["text-on-secondary-fill", "background-fill-secondary"],
	["text-on-secondary-fill-information", "background-fill-secondary-information"],
	["text-on-secondary-fill-positive", "background-fill-secondary-positive"],
	["text-on-secondary-fill-warning", "background-fill-secondary-warning"],
	["text-on-secondary-fill-negative", "background-fill-secondary-negative"],
	["focus-ring", "background-canvas"],
] as const;

export const needed = (ink: string) => (ink === "focus-ring" ? 3 : 4.5);

type Pixel = readonly [number, number, number];

const linear = (part: number) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
const light = ([red, green, blue]: Pixel) =>
	0.2126 * linear(red / 255) + 0.7152 * linear(green / 255) + 0.0722 * linear(blue / 255);

export function ratioOf(one: Pixel, other: Pixel): number {
	const [low, high] = [light(one), light(other)].sort((a, b) => a - b);
	return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05);
}

/** Paints colours on top of each other, the lowest first, and says what is seen. */
function painter(): (colors: readonly string[]) => Pixel {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 1;
	const pen = canvas.getContext("2d", { willReadFrequently: true });
	return (colors) => {
		if (pen === null) return [0, 0, 0];
		pen.clearRect(0, 0, 1, 1);
		for (const color of colors) {
			pen.fillStyle = color;
			pen.fillRect(0, 0, 1, 1);
		}
		const [red = 0, green = 0, blue = 0] = pen.getImageData(0, 0, 1, 1).data;
		return [red, green, blue];
	};
}

/** The contrast of each of `PAIRS`, in their order. */
export function measureTokens(): readonly number[] {
	const paint = painter();
	const probe = document.createElement("i");
	document.body.append(probe);
	const color = (token: string) => {
		probe.style.color = `var(--semantic-color-${token})`;
		return getComputedStyle(probe).color;
	};
	const surface = color("background-surface");
	const ratios = PAIRS.map(([ink, ground]) => {
		const under = [surface, color(ground)];
		return ratioOf(paint([...under, color(ink)]), paint(under));
	});
	probe.remove();
	return ratios;
}

export type DrawnText = { readonly part: string; readonly words: string; readonly ratio: number };

/** Every part under `root` that holds words of its own, with their contrast as drawn. What is turned off may be faint. */
export function measureParts(root: Element): readonly DrawnText[] {
	const paint = painter();
	const found: DrawnText[] = [];
	for (const part of root.querySelectorAll("[data-primitive]")) {
		const words = [...part.childNodes]
			.filter((node) => node.nodeType === Node.TEXT_NODE)
			.map((node) => node.textContent)
			.join("")
			.trim();
		if (words === "" || part.closest(":disabled, [data-disabled]:not([data-disabled=false])") !== null) continue;
		const grounds: string[] = [];
		for (let at: Element | null = part; at !== null; at = at.parentElement)
			grounds.unshift(getComputedStyle(at).backgroundColor);
		const ratio = ratioOf(paint([...grounds, getComputedStyle(part).color]), paint(grounds));
		found.push({ part: part.getAttribute("data-primitive") ?? "", words, ratio });
	}
	return found;
}
