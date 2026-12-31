// The text in a file, for an agent to read: plain text as it is, and what stands in a Word, Excel or PowerPoint file.
// Those are zip files with XML in them. Nothing in a file is run, and a file that unpacks to too much isn't read.
import { inflateRawSync } from "node:zlib";
import { ServiceError } from "./failures.ts";

const MOST_UNPACKED = 60 * 1024 * 1024;
const MOST_TEXT = 60_000;
const MOST_IMAGE = 3_500_000;

const no = (why: string) => new ServiceError(why, undefined, true);

/** The files in a zip, each unpacked only when it is asked for. */
function zipOf(bytes: Buffer): { names: string[]; read(name: string): string | undefined } {
	const end = bytes.lastIndexOf(Buffer.from("PK\u0005\u0006", "latin1"));
	const files = new Map<string, { at: number; packed: number; how: number }>();
	try {
		if (end < 0) throw new Error("no end");
		let at = bytes.readUInt32LE(end + 16);
		for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
			if (bytes.readUInt32LE(at) !== 0x02014b50) throw new Error("no entry");
			const [name, extra, comment] = [28, 30, 32].map((where) => bytes.readUInt16LE(at + where));
			files.set(bytes.toString("utf8", at + 46, at + 46 + name!), {
				how: bytes.readUInt16LE(at + 10),
				packed: bytes.readUInt32LE(at + 20),
				at: bytes.readUInt32LE(at + 42),
			});
			at += 46 + name! + extra! + comment!;
		}
	} catch {
		throw no("This file is damaged or locked with a password, so Pi can't read it");
	}
	let left = MOST_UNPACKED;
	return {
		names: [...files.keys()],
		read: (name) => {
			const file = files.get(name);
			if (!file) return undefined;
			try {
				const from = file.at + 30 + bytes.readUInt16LE(file.at + 26) + bytes.readUInt16LE(file.at + 28);
				const packed = bytes.subarray(from, from + file.packed);
				const whole = file.how === 0 ? packed : inflateRawSync(packed, { maxOutputLength: Math.max(left, 1) });
				left -= whole.byteLength;
				return whole.toString("utf8");
			} catch {
				throw no("This file is damaged or too large to read");
			}
		},
	};
}

const NAMED: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (xml: string) =>
	xml.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]+));/gi, (all, dec, hex, name) => {
		const code = dec ? Number(dec) : hex ? Number.parseInt(hex, 16) : 0;
		return name ? (NAMED[name] ?? all) : code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
	});
const attribute = (tag: string, name: string) => plain(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? "");

/** Text in `<x:t>`, a line for each paragraph. */
function paragraphs(xml: string): string {
	let out = "";
	for (const [whole, text] of xml.matchAll(
		/<(?:w|a):t(?:\s[^<>]*)?>([^<]*)<|<(?:w|a):(?:tab|br|cr)\b[^<>]*\/>|<\/(?:w|a):(?:p|tc)>/g,
	)) {
		if (text !== undefined) out += plain(text);
		else if (whole.startsWith("</")) out = whole.endsWith("tc>") ? `${out.replace(/\n$/, "")}\t` : `${out}\n`;
		else out += /^<\w:tab/.test(whole) ? "\t" : "\n";
	}
	return out.replace(/\n{3,}/g, "\n\n").trim();
}

function word(bytes: Buffer): string {
	const zip = zipOf(bytes);
	const parts = ["word/document.xml", "word/footnotes.xml", "word/endnotes.xml"].map((name) => zip.read(name));
	if (parts[0] === undefined) throw no("This isn't a Word file Pi can read");
	return parts
		.map((xml) => paragraphs(xml ?? ""))
		.filter(Boolean)
		.join("\n\n");
}

const numberIn = (name: string) => Number(/(\d+)\.xml$/.exec(name)?.[1] ?? 0);
function slides(bytes: Buffer): string {
	const zip = zipOf(bytes);
	const all = zip.names
		.filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
		.sort((a, b) => numberIn(a) - numberIn(b));
	if (all.length === 0) throw no("This isn't a PowerPoint file Pi can read");
	return all.map((name, at) => `# Slide ${at + 1}\n${paragraphs(zip.read(name) ?? "")}`).join("\n\n");
}

const isDate = (format: string) => /[ymdhs]/i.test(format.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""));
/** Excel counts days, from 1900 or on old Macs from 1904. */
const dateOf = (value: number, from1904: boolean) => {
	const at = new Date(Math.round((value - (from1904 ? 24_107 : 25_569)) * 86_400) * 1000);
	if (Number.isNaN(at.getTime())) return String(value);
	const text = at.toISOString();
	if (value < 1) return text.slice(11, 16);
	return Number.isInteger(value) ? text.slice(0, 10) : text.slice(0, 16).replace("T", " ");
};
function sheets(bytes: Buffer): string {
	const zip = zipOf(bytes);
	const book = zip.read("xl/workbook.xml");
	if (book === undefined) throw no("This isn't an Excel file Pi can read");
	const texts = [...(zip.read("xl/sharedStrings.xml") ?? "").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(([, one]) =>
		[...(one ?? "").replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^<>]*)?>([^<]*)</g)]
			.map(([, text]) => plain(text ?? ""))
			.join(""),
	);
	const styles = zip.read("xl/styles.xml") ?? "";
	const own = new Map(
		[...styles.matchAll(/<numFmt\s[^<>]*>/g)].map(([tag]) => [
			attribute(tag, "numFmtId"),
			attribute(tag, "formatCode"),
		]),
	);
	const dates = [...(/<cellXfs\b[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] ?? "").matchAll(/<xf\s[^<>]*>/g)].map(
		([tag]) => {
			const id = attribute(tag, "numFmtId");
			const known = Number(id);
			return own.has(id) ? isDate(own.get(id) ?? "") : (known >= 14 && known <= 22) || (known >= 45 && known <= 47);
		},
	);
	const from1904 = /<workbookPr\b[^<>]*\sdate1904="(?:1|true)"/.test(book);
	const places = new Map(
		[...(zip.read("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<Relationship\s[^<>]*>/g)].map(([tag]) => [
			attribute(tag, "Id"),
			attribute(tag, "Target").replace(/^\/?(?:xl\/)?/, "xl/"),
		]),
	);
	return [...book.matchAll(/<sheet\s[^<>]*>/g)]
		.map(([tag]) => {
			const xml = zip.read(places.get(attribute(tag, "r:id")) ?? "") ?? "";
			const rows = [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(([, row]) => {
				const cells = [...(row ?? "").matchAll(/<c\b([^<>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].flatMap(
					([, head, inner]) => {
						const cell = ` ${head}`;
						const raw = plain(/<v[^<>]*>([^<]*)</.exec(inner ?? "")?.[1] ?? "");
						const type = attribute(cell, "t");
						const value =
							type === "s"
								? (texts[Number(raw)] ?? "")
								: type === "inlineStr"
									? [...(inner ?? "").matchAll(/<t(?:\s[^<>]*)?>([^<]*)</g)]
											.map(([, one]) => plain(one ?? ""))
											.join("")
									: type === "" && raw !== "" && dates[Number(attribute(cell, "s"))]
										? dateOf(Number(raw), from1904)
										: raw;
						// Each cell says where it is: an empty one before it doesn't move it.
						return value === "" ? [] : [`${attribute(cell, "r")}: ${value.replace(/\s+/g, " ")}`];
					},
				);
				return cells.join(" | ");
			});
			const hidden = attribute(tag, "state") === "" || attribute(tag, "state") === "visible" ? "" : " (hidden)";
			return `# ${attribute(tag, "name")}${hidden}\n${rows.filter(Boolean).join("\n")}`;
		})
		.join("\n\n");
}

const TEXT = /^(?:text\/|application\/(?:json|xml|x-yaml|yaml|javascript|sql|rtf)\b)|\+(?:json|xml)$/i;
const TEXT_ENDING =
	/\.(?:txt|md|markdown|csv|tsv|json|jsonl|xml|html?|ya?ml|log|ini|toml|ics|vcf|eml|sql|js|ts|tsx|jsx|css|py|rb|go|rs|java|sh|srt|vtt)$/i;
function decoded(bytes: Buffer): string {
	if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
	if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder("windows-1252").decode(bytes);
	}
}

const IMAGE = /^image\/(?:png|jpeg|gif|webp)$/;
export interface Given {
	readonly name: string;
	readonly type: string;
	/** Its page, for a file only a person can open. */
	readonly link?: string;
}
const readable = ({ name, type }: Given): ((bytes: Buffer) => string) | undefined => {
	if (/\.(?:docx|docm|dotx)$/i.test(name)) return word;
	if (/\.(?:xlsx|xlsm|xltx)$/i.test(name)) return sheets;
	if (/\.(?:pptx|pptm|ppsx)$/i.test(name)) return slides;
	return TEXT_ENDING.test(name) || TEXT.test(type) ? decoded : undefined;
};
/** Refuses before anything is loaded what couldn't be read then. */
export function mustBeReadable(file: Given): void {
	if (readable(file) || IMAGE.test(file.type)) return;
	const kind = /\.pdf$/i.test(file.name) ? "PDF files" : "files of this kind";
	throw no(`Pi can't read ${kind} yet${file.link ? `. The person can open it: ${file.link}` : ""}`);
}

/** What a tool gives an agent of a file: its text from `from` on, or the picture. */
export function contentOf(file: Given, bytes: Buffer, from = 0): Record<string, unknown> {
	const { name, type } = file;
	const read = readable(file);
	if (!read) {
		mustBeReadable(file);
		if (bytes.byteLength > MOST_IMAGE) throw no("This picture is too large to look at");
		return {
			content: [
				{ type: "text", text: JSON.stringify({ name }) },
				{ type: "image", data: bytes.toString("base64"), mimeType: type },
			],
		};
	}
	const whole = read(bytes);
	const text = whole.slice(from, from + MOST_TEXT);
	const more = from + text.length < whole.length ? { goesOnAt: from + text.length, length: whole.length } : {};
	const about = { name, ...(from > 0 ? { from } : {}), ...more };
	return {
		content: [
			{ type: "text", text: JSON.stringify(about) },
			{ type: "text", text },
		],
		structuredContent: { ...about, text },
	};
}
