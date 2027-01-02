// A README's `screenshot.webp`: what the page shows, at twice the size. A test that has the page as it should look calls it
// by its relative path: tests run in this repository only, so a plugin needs no copy.
import { writeFile } from "node:fs/promises";
import type { openPage, Viewport } from "@earendil-works/pi-roam/v1/testing";

export async function readmeShot(browser: Awaited<ReturnType<typeof openPage>>["browser"], path: string, size: Viewport): Promise<void> {
	await browser.size(size);
	await browser.call("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: 2, mobile: size.phone });
	// What a new size sets in motion has to come to rest.
	await new Promise((resolve) => setTimeout(resolve, 600));
	const { data } = (await browser.call("Page.captureScreenshot", { format: "webp", quality: 90 })) as { readonly data: string };
	await writeFile(path, Buffer.from(data, "base64"));
	await browser.size(size);
}
