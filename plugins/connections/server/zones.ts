// Times as people say them: a date, a time and the zone they are in. Outlook knows few zones by their usual names, so
// another one is written as one that keeps the same time all year.
import { ServiceError } from "./failures.ts";

/** The names Microsoft's documentation lists for Outlook. */
const KNOWN = `
	Pacific/Honolulu America/Anchorage America/Santa_Isabel America/Los_Angeles America/Phoenix
	America/Chihuahua America/Denver America/Guatemala America/Chicago America/Mexico_City America/Regina
	America/Bogota America/New_York America/Indiana/Indianapolis America/Caracas America/Asuncion
	America/Halifax America/Cuiaba America/La_Paz America/Santiago America/St_Johns America/Sao_Paulo
	America/Argentina/Buenos_Aires America/Cayenne America/Godthab America/Montevideo America/Bahia
	Atlantic/Azores Atlantic/Cape_Verde Africa/Casablanca Europe/London Atlantic/Reykjavik Europe/Berlin
	Europe/Budapest Europe/Paris Europe/Warsaw Africa/Lagos Africa/Windhoek Europe/Bucharest Asia/Beirut
	Africa/Cairo Asia/Damascus Africa/Johannesburg Europe/Kyiv Europe/Istanbul Asia/Jerusalem Asia/Amman
	Asia/Baghdad Europe/Kaliningrad Asia/Riyadh Africa/Nairobi Asia/Tehran Asia/Dubai Asia/Baku
	Europe/Moscow Indian/Mauritius Asia/Tbilisi Asia/Yerevan Asia/Kabul Asia/Karachi Asia/Kolkata
	Asia/Colombo Asia/Kathmandu Asia/Dhaka Asia/Yekaterinburg Asia/Yangon Asia/Bangkok Asia/Novosibirsk
	Asia/Shanghai Asia/Krasnoyarsk Asia/Singapore Australia/Perth Asia/Taipei Asia/Ulaanbaatar Asia/Irkutsk
	Asia/Tokyo Asia/Seoul Australia/Adelaide Australia/Darwin Australia/Brisbane Australia/Sydney
	Pacific/Port_Moresby Australia/Hobart Asia/Yakutsk Pacific/Guadalcanal Asia/Vladivostok Pacific/Auckland
	Pacific/Fiji Asia/Magadan Pacific/Tongatapu Pacific/Apia Pacific/Kiritimati
`
	.trim()
	.split(/\s+/);

const DAY_MS = 86_400_000;
const formats = new Map<string, Intl.DateTimeFormat>();
function formatFor(zone: string): Intl.DateTimeFormat {
	const kept = formats.get(zone);
	if (kept) return kept;
	try {
		const made = new Intl.DateTimeFormat("en-US", {
			timeZone: zone,
			hourCycle: "h23",
			year: "numeric",
			month: "numeric",
			day: "numeric",
			hour: "numeric",
			minute: "numeric",
			second: "numeric",
		});
		formats.set(zone, made);
		return made;
	} catch {
		throw new ServiceError(`"${zone}" is no time zone. Give a name such as Europe/Vienna`, undefined, true);
	}
}
/** What a clock in `zone` shows at a moment, as if it were UTC. */
function clockAt(zone: string, at: number): number {
	const of = Object.fromEntries(
		formatFor(zone)
			.formatToParts(at)
			.map(({ type, value }) => [type, Number(value)]),
	);
	return Date.UTC(of.year!, of.month! - 1, of.day!, of.hour!, of.minute!, of.second!);
}

const LOCAL = /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d)?)?$/;
/** The moment a clock in `zone` shows `local`. */
export function momentOf(local: string, zone: string): number {
	const said = LOCAL.test(local) ? Date.parse(local.length === 10 ? `${local}T00:00Z` : `${local}Z`) : Number.NaN;
	if (Number.isNaN(said))
		throw new ServiceError(`"${local}" is no time. Write it like 2027-03-01T09:30`, undefined, true);
	// The second look is for a time close to when the clocks change.
	const near = said - (clockAt(zone, said) - said);
	return said - (clockAt(zone, near) - near);
}
/** What a clock in `zone` shows at a moment: `2027-03-01T09:30`. */
export const localAt = (at: number, zone: string): string => new Date(clockAt(zone, at)).toISOString().slice(0, 16);

const found = new Map<string, string>();
/** A name Outlook knows for `zone`, `UTC` where none of them keeps its time. */
export function outlookZone(zone: string): string {
	formatFor(zone);
	if (zone === "UTC" || KNOWN.includes(zone)) return zone;
	const kept = found.get(zone);
	if (kept) return kept;
	const from = Date.now();
	const same = (other: string, step: number) => {
		for (let day = 0; day < 730; day += step)
			if (clockAt(zone, from + day * DAY_MS) !== clockAt(other, from + day * DAY_MS)) return false;
		return true;
	};
	const name = KNOWN.find((other) => same(other, 91) && same(other, 1)) ?? "UTC";
	found.set(zone, name);
	return name;
}
/** A time as Outlook takes it. */
export function forOutlook(local: string, zone: string): { dateTime: string; timeZone: string } {
	const name = outlookZone(zone);
	const moment = momentOf(local, zone);
	return { dateTime: `${localAt(moment, name)}:00`, timeZone: name };
}
