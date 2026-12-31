// The services' own marks, in their own colors.

import { PublicIcon } from "@earendil-works/pi-roam/v1/web";
import type { ComponentType, ReactNode } from "react";
import { hostOf } from "../added.ts";
import { type BuiltInId, builtIn, SERVICE_IDS, SERVICES, type ServiceId } from "../services.ts";
import { LOGO_FILES } from "./logo-files.ts";
import styles from "./styles.module.css";

const Gmail = () => (
	<svg aria-hidden="true" viewBox="52 42 88 66">
		<path d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" fill="#4285f4" />
		<path d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" fill="#34a853" />
		<path d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" fill="#fbbc04" />
		<path d="M72 74V48l24 18 24-18v26L96 92" fill="#ea4335" />
		<path d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" fill="#c5221f" />
	</svg>
);

const Drive = () => (
	<svg aria-hidden="true" viewBox="0 0 87.3 78">
		<path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
		<path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47" />
		<path
			d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
			fill="#ea4335"
		/>
		<path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
		<path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
		<path
			d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
			fill="#ffba00"
		/>
	</svg>
);

/** Drawn for this plugin: the collections have no free one. */
const Contacts = () => (
	<svg aria-hidden="true" viewBox="0 0 48 48">
		<rect fill="#1a73e8" height="44" rx="9" width="44" x="2" y="2" />
		<circle cx="24" cy="18.5" fill="#fff" r="7" />
		<path d="M10.5 37c0-6.6 6-10 13.500-10s13.500 3.400 13.500 10z" fill="#fff" />
	</svg>
);

/** The others' are among the files. */
const LOGOS: Readonly<Partial<Record<BuiltInId, ComponentType>>> = { gmail: Gmail, drive: Drive, contacts: Contacts };

/** All of Microsoft's services answer at one host: their logos go by where people open them. */
const PAGES: Readonly<Partial<Record<BuiltInId, string>>> = {
	outlook: "outlook.office.com",
	"outlook-calendar": "outlook.office.com",
	onedrive: "onedrive.live.com",
};

/** The logo that belongs to a server's host: of its own domain, whatever name others gave it. */
export function fileOf(host: string) {
	const parts = host.toLowerCase().split(".");
	for (let at = 0; at < parts.length - 1; at++) {
		const domain = parts.slice(at).join(".");
		if (Object.hasOwn(LOGO_FILES, domain)) return LOGO_FILES[domain];
	}
	return undefined;
}

const bare = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const BY_NAME: ReadonlyMap<string, string> = new Map(
	Object.keys(LOGO_FILES).map((domain) => [bare(domain.split(".")[0] ?? ""), domain]),
);
/**
 * Whose logo an app behind an account gets, such as `google-calendar` at Executor, which often doesn't say where the app
 * goes. Only for these: the person put them there, and signs in to none of them here.
 */
export function appLogo(id: string): { readonly service: ServiceId; readonly host: string } {
	const name = bare(id.replace(/-\d+$/, ""));
	const known = SERVICE_IDS.find((service) => bare(SERVICES[service].title) === name);
	return { service: known ?? "added-behind", host: BY_NAME.get(name) ?? "" };
}

/** A service's logo, from this plugin's own files: nothing is asked of the service or anyone else. */
export function Logo({
	host = "",
	otherwise = <PublicIcon />,
	service,
}: {
	/** Where an added service's server is. */
	readonly host?: string | undefined;
	/** For one without a logo here. */
	readonly otherwise?: ReactNode;
	readonly service: ServiceId;
}) {
	const known = builtIn(service);
	const Own = known && LOGOS[known];
	if (Own) return <Own />;
	const [url, kind] = fileOf(known ? (PAGES[known] ?? hostOf(SERVICES[known].url)) : host) ?? [];
	if (url === undefined) return otherwise;
	if (kind === "outline")
		return <span className={styles.outline} data-logo="" style={{ maskImage: `url("${url}")` }} />;
	return <img alt="" className={kind === "mixed" ? styles.mixed : undefined} data-logo="" loading="lazy" src={url} />;
}
