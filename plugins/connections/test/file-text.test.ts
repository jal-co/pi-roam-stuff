// What an agent gets to read of a file, and what it doesn't.
import assert from "node:assert/strict";
import { it } from "node:test";
import { contentOf, mustBeReadable } from "../server/file-text.ts";
import { zip } from "./zip.ts";

const read = (name: string, bytes: Buffer, from = 0) =>
	contentOf({ name, type: "" }, bytes, from).structuredContent as { text: string; goesOnAt?: number };

it("reads a Word file: paragraphs, tables, signs and footnotes", () => {
	const document = `<w:document><w:body><w:p><w:r><w:t>Offer &amp; terms</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Total </w:t><w:tab/><w:t>1200</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Design</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>800</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>`;
	const { text } = read(
		"offer.docx",
		zip({ "word/document.xml": document, "word/footnotes.xml": "<w:p><w:r><w:t>Plus tax</w:t></w:r></w:p>" }),
	);
	assert.equal(text, "Offer & terms\nTotal \t1200\nDesign\t800\n\nPlus tax");
});

it("reads an Excel file: each value with its cell, dates as dates, every sheet", () => {
	const { text } = read(
		"plan.xlsx",
		zip({
			"xl/workbook.xml": `<workbook><sheets><sheet name="Plan" sheetId="1" r:id="rId1"/><sheet name="Old" sheetId="2" state="hidden" r:id="rId2"/></sheets></workbook>`,
			"xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>`,
			"xl/sharedStrings.xml": `<sst><si><t>Start</t></si><si><r><t>Kick</t></r><r><t>off</t></r></si></sst>`,
			"xl/styles.xml": `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="0.00 &quot;days&quot;"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/></cellXfs></styleSheet>`,
			"xl/worksheets/sheet1.xml": `<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"/><c r="C1" s="1"><v>46082</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="2"><f>1+1</f><v>2</v></c></row></sheetData></worksheet>`,
			"xl/worksheets/sheet2.xml": `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>gone</t></is></c></row></sheetData></worksheet>`,
		}),
	);
	assert.equal(text, "# Plan\nA1: Start | C1: 2026-03-01\nA2: Kickoff | B2: 2\n\n# Old (hidden)\nA1: gone");
});

it("reads slides in their order", () => {
	const slide = (words: string) => `<p:sld><a:p><a:r><a:t>${words}</a:t></a:r></a:p></p:sld>`;
	const files = Object.fromEntries([10, 2, 1].map((n) => [`ppt/slides/slide${n}.xml`, slide(`No ${n}`)]));
	assert.equal(read("deck.pptx", zip(files)).text, "# Slide 1\nNo 1\n\n# Slide 2\nNo 2\n\n# Slide 3\nNo 10");
});

it("gives a long text in parts, in any of the usual encodings", () => {
	const long = Buffer.from("ä".repeat(70_000));
	const first = read("notes.txt", long);
	assert.equal(first.goesOnAt, 60_000);
	const rest = read("notes.txt", long, first.goesOnAt);
	assert.deepEqual([rest.text.length, rest.goesOnAt], [10_000, undefined]);
	assert.equal(read("old.csv", Buffer.from([0x4d, 0xfc, 0x6c, 0x6c])).text, "Müll");
	assert.equal(read("export.txt", Buffer.from("\ufeffHi", "utf16le")).text, "Hi");
});

it("shows a picture, and says of what it can't read where a person can open it", () => {
	const { content } = contentOf({ name: "plan.png", type: "image/png" }, Buffer.from("x")) as { content: unknown[] };
	assert.deepEqual(content[1], { type: "image", data: "eA==", mimeType: "image/png" });
	const refuses = (name: string, why: RegExp, link?: string) =>
		assert.throws(() => mustBeReadable({ name, type: "application/octet-stream", ...(link ? { link } : {}) }), why);
	refuses("offer.pdf", /can't read PDF files yet\. The person can open it: https:\/\/x/, "https://x");
	refuses("setup.exe", /files of this kind/);
});

it("refuses a damaged file, and one that unpacks to too much", () => {
	assert.throws(() => read("offer.docx", Buffer.from("not a zip")), /damaged or locked/);
	assert.throws(() => read("offer.docx", zip({ "other.xml": "" })), /isn't a Word file/);
	const bomb = zip({ "word/document.xml": Buffer.alloc(61 * 1024 * 1024) });
	assert.ok(bomb.byteLength < 100_000);
	assert.throws(() => read("offer.docx", bomb), /too large/);
});
