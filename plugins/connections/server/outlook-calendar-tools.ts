// Outlook's calendar: what agents can look up and, after a person's yes, enter, change and answer. Nothing deletes.
import { isRecord } from "../json.ts";
import { ServiceError } from "./failures.ts";
import {
	answer,
	type Graph,
	type GraphTools,
	LIMIT,
	limitOf,
	listIn,
	NEXT,
	nextOf,
	oneOfThese,
	part,
	string,
	strings,
	takes,
	textIn,
	tidy,
	yesNo,
} from "./graph.ts";
import { forOutlook, localAt, momentOf, outlookZone } from "./zones.ts";

type Json = Record<string, unknown>;

const ZONE = string(
	"The time zone all times here are in, such as Europe/Vienna. The person's own, unless they say another",
);
const START = string("When it starts, in timeZone: 2027-03-01T09:30, or 2027-03-01 for a whole day");
const END = string("When it ends, in timeZone. For whole days the day after the last one");
const WHERE = string("From list_calendars. Left out: the person's main calendar");
const EVENT = string("The event's id, from list_events");
const GUESTS = "Plain addresses, such as user@example.com";
const SLOT_MINUTES = 30;

const no = (why: string) => new ServiceError(why, undefined, true);
const inZone = (zone: unknown) => ({ Prefer: `outlook.timezone="${outlookZone(String(zone))}"` });
const text = 'outlook.body-content-type="text"';
const addressIn = (one: unknown): string => {
	const { address, name } = isRecord(one) && isRecord(one.emailAddress) ? one.emailAddress : {};
	return textIn(name) && name !== address ? `${textIn(name)} <${textIn(address)}>` : textIn(address);
};
const time = (one: unknown) => (isRecord(one) ? textIn(one.dateTime).slice(0, 16) : "");

/** In one line, as the card of a change shows it. */
const when = ({ end, isAllDay, start }: Json): string => {
	const [from, to] = [time(start).replace("T", " "), time(end).replace("T", " ")];
	if (from === "") return "";
	if (isAllDay) return `${from.slice(0, 10)}, whole day`;
	const until = to.slice(0, 10) === from.slice(0, 10) ? to.slice(11) : to;
	return `${from} to ${until} (${isRecord(start) ? textIn(start.timeZone) : ""})`;
};
const eventOf = (event: Json, more: Json = {}): Json =>
	tidy({
		id: event.id,
		title: event.subject,
		start: time(event.start),
		end: time(event.end),
		timeZone: isRecord(event.start) ? event.start.timeZone : undefined,
		when: when(event),
		allDay: event.isAllDay || undefined,
		cancelled: event.isCancelled || undefined,
		place: isRecord(event.location) ? event.location.displayName : undefined,
		organizer: addressIn(event.organizer),
		organizedByThisAccount: event.isOrganizer,
		answer: isRecord(event.responseStatus) ? event.responseStatus.response : undefined,
		showAs: event.showAs,
		guests: (Array.isArray(event.attendees) ? event.attendees.filter(isRecord) : []).map((guest) =>
			tidy({
				who: addressIn(guest),
				optional: guest.type === "optional" || undefined,
				answer: isRecord(guest.status) ? guest.status.response : undefined,
			}),
		),
		online: isRecord(event.onlineMeeting) ? event.onlineMeeting.joinUrl : undefined,
		// One date of a series, or the series itself.
		kind: event.type === "singleInstance" ? undefined : event.type,
		seriesId: event.seriesMasterId,
		link: event.webLink,
		...more,
	});
const LISTED =
	"id,subject,start,end,isAllDay,isCancelled,location,organizer,isOrganizer,responseStatus,showAs,attendees,onlineMeeting,type,seriesMasterId,webLink";

const guests = (list: unknown, type: "required" | "optional"): Json[] =>
	(Array.isArray(list) ? list : []).map((address) => {
		if (!/^[^\s@<>,;]+@[^\s@<>,;]+$/.test(String(address))) throw no(`"${address}" is no plain address`);
		return { emailAddress: { address }, type };
	});
/** Start and end as Outlook takes them. A whole day is a date without a time. */
function span({ end, start, timeZone }: Json): Json {
	if (typeof start !== "string" || typeof end !== "string" || typeof timeZone !== "string")
		throw no("A time needs start, end and timeZone together");
	const isAllDay = start.length === 10;
	if (isAllDay !== (end.length === 10)) throw no("Give a time of day for both start and end, or for neither");
	if (momentOf(end, timeZone) <= momentOf(start, timeZone)) throw no("It ends before it starts");
	if (!isAllDay) return { start: forOutlook(start, timeZone), end: forOutlook(end, timeZone), isAllDay };
	const zone = outlookZone(timeZone);
	const day = (date: string) => ({ dateTime: `${date}T00:00:00`, timeZone: zone });
	return { start: day(start), end: day(end), isAllDay };
}
const eventAt = (id: unknown) => `/me/events/${part(id)}`;
const done = (event: Json, what: string): Json => answer({ done: what, event: eventOf(event) });

export const CALENDAR_ANSWERS = { yes: "accept", maybe: "tentativelyAccept", no: "decline" } as const;

export const CALENDAR: GraphTools = {
	list_calendars: {
		description: "The calendars of this account, also those others share with it.",
		schema: takes({}),
		run: async (_args, graph) => {
			const found = await graph.get("/me/calendars", {
				$select: "id,name,owner,canEdit,isDefaultCalendar",
				$top: 100,
			});
			const calendars = listIn(found).map(({ canEdit, id, isDefaultCalendar, name, owner }) =>
				tidy({
					id,
					name,
					owner: isRecord(owner) ? owner.address : undefined,
					canEdit,
					main: isDefaultCalendar || undefined,
				}),
			);
			return answer({ calendars });
		},
	},
	list_events: {
		description:
			"The events in a span of time, each date of a repeating one by itself. All times come in the timeZone you give.",
		schema: takes(
			{
				start: string("From when, in timeZone: 2027-03-01T00:00"),
				end: string("Until when, in timeZone"),
				timeZone: ZONE,
				calendarId: WHERE,
				limit: LIMIT,
				next: NEXT,
			},
			"start",
			"end",
			"timeZone",
		),
		run: async (args, graph) => {
			const { calendarId, end, next, start, timeZone } = args;
			const zone = String(timeZone);
			const path = calendarId === undefined ? "/me/calendarView" : `/me/calendars/${part(calendarId)}/calendarView`;
			const query = {
				startDateTime: new Date(momentOf(String(start), zone)).toISOString(),
				endDateTime: new Date(momentOf(String(end), zone)).toISOString(),
				$select: LISTED,
				$orderby: "start/dateTime",
				$top: limitOf(args),
			};
			const found = await graph.page(path, query, next, inZone(zone));
			return answer({ events: listIn(found).map((event) => eventOf(event)), ...nextOf(path, found) });
		},
	},
	get_event: {
		description: "One event with its text and everyone invited.",
		schema: takes({ eventId: EVENT, timeZone: ZONE }, "eventId"),
		run: async ({ eventId, timeZone = "UTC" }, graph) => {
			const { Prefer } = inZone(timeZone);
			const event = await graph.get(
				eventAt(eventId),
				{ $select: `${LISTED},body` },
				{ Prefer: `${Prefer}, ${text}` },
			);
			return answer(eventOf(event, { text: isRecord(event.body) ? textIn(event.body.content).trim() : undefined }));
		},
	},
	check_availability: {
		description:
			"When people of the same company are free or busy, and when all of them are free. For company accounts only.",
		schema: takes(
			{
				addresses: strings("Whose, up to 20, the person's own too if they should be there"),
				start: string("From when, in timeZone: 2027-03-01T08:00"),
				end: string("Until when, in timeZone"),
				timeZone: ZONE,
			},
			"addresses",
			"start",
			"end",
			"timeZone",
		),
		run: async ({ addresses, end, start, timeZone }, graph) => {
			const zone = String(timeZone);
			const schedules = addresses as string[];
			if (schedules.length === 0 || schedules.length > 20) throw no("Give between 1 and 20 addresses");
			const body = {
				schedules,
				startTime: forOutlook(String(start), zone),
				endTime: forOutlook(String(end), zone),
				availabilityViewInterval: SLOT_MINUTES,
			};
			const all = listIn(await graph.post("/me/calendar/getSchedule", body, inZone(zone)));
			const views = all.map(({ availabilityView }) => textIn(availabilityView));
			const from = momentOf(String(start), zone);
			const at = (slot: number) => localAt(from + slot * SLOT_MINUTES * 60_000, zone);
			const free: { start: string; end: string }[] = [];
			// Someone whose calendar can't be seen isn't free for sure.
			const sure = views.length === schedules.length && views.every((view) => view !== "");
			const slots = sure ? Math.min(...views.map((view) => view.length)) : 0;
			for (let slot = 0; slot < slots; slot++) {
				if (!views.every((view) => view[slot] === "0")) continue;
				const last = free.at(-1);
				if (last?.end === at(slot)) last.end = at(slot + 1);
				else free.push({ start: at(slot), end: at(slot + 1) });
			}
			const people = all.map(({ error, scheduleId, scheduleItems }) =>
				tidy({
					who: scheduleId,
					unknown: isRecord(error) ? textIn(error.message) || "Microsoft doesn't say" : undefined,
					busy: (Array.isArray(scheduleItems) ? scheduleItems.filter(isRecord) : []).map((item) =>
						tidy({ start: time(item.start), end: time(item.end), as: item.status, title: item.subject }),
					),
				}),
			);
			return answer({ timeZone, ...(sure ? { everyoneFree: free } : {}), people });
		},
	},
	create_event: {
		description:
			"Enters an event. Outlook sends an invitation to every guest at once. The person sees it whole and decides.",
		schema: takes(
			{
				title: string("What it is called"),
				start: START,
				end: END,
				timeZone: ZONE,
				place: string("Where"),
				text: string("What it is about, plain text. The guests get it too"),
				guests: strings(GUESTS),
				optionalGuests: strings("Those who may come but needn't. Plain addresses"),
				onlineMeeting: yesNo("Whether it gets a Microsoft Teams link. For company accounts"),
				showAs: oneOfThese(["free", "tentative", "busy", "oof"], "How the time shows to others. Left out: busy"),
				calendarId: WHERE,
			},
			"title",
			"start",
			"end",
			"timeZone",
		),
		run: async (args, graph) => {
			const { calendarId, onlineMeeting, optionalGuests, place, showAs, text, title } = args;
			const body = {
				subject: title,
				...span(args),
				...(place === undefined ? {} : { location: { displayName: place } }),
				...(text === undefined ? {} : { body: { contentType: "text", content: text } }),
				attendees: [...guests(args.guests, "required"), ...guests(optionalGuests, "optional")],
				...(onlineMeeting ? { isOnlineMeeting: true, onlineMeetingProvider: "teamsForBusiness" } : {}),
				...(showAs === undefined ? {} : { showAs }),
			};
			const path = calendarId === undefined ? "/me/events" : `/me/calendars/${part(calendarId)}/events`;
			graph.going = true;
			return done(await graph.post(path, body, inZone(args.timeZone)), "The event is in the calendar");
		},
	},
	update_event: {
		description:
			"Changes an event this account organizes. Give only what changes. Outlook tells the guests. For one date of a repeating event give that date's id.",
		schema: takes(
			{
				eventId: EVENT,
				title: string("Its new title"),
				start: START,
				end: END,
				timeZone: ZONE,
				place: string("Where, instead of before"),
				text: string("Its text, instead of all before. Not for an event with an online meeting"),
				addGuests: strings(GUESTS),
				removeGuests: strings("Who is no longer invited. Plain addresses"),
			},
			"eventId",
		),
		run: async (args, graph) => {
			const { addGuests, eventId, place, removeGuests, text, title } = args;
			if (Object.keys(args).length < 2) throw no("Say what should change");
			const now = await graph.get(eventAt(eventId), { $select: "isOrganizer,isOnlineMeeting,type,attendees" });
			if (now.isOrganizer === false) throw no("Only who organizes this event can change it. It can be answered");
			const timed = args.start !== undefined || args.end !== undefined;
			if (timed && now.type === "seriesMaster")
				throw no("Pi can't move a whole series. Change its dates one by one, or the person moves it in Outlook");
			if (text !== undefined && now.isOnlineMeeting)
				throw no("The text of this event holds the link to its online meeting, so Pi doesn't replace it");
			const there = Array.isArray(now.attendees) ? now.attendees.filter(isRecord) : [];
			const isOf = (guest: Json, address: unknown) =>
				isRecord(guest.emailAddress) &&
				textIn(guest.emailAddress.address).toLowerCase() === String(address).toLowerCase();
			const gone = Array.isArray(removeGuests) ? removeGuests : [];
			for (const address of gone)
				if (!there.some((guest) => isOf(guest, address))) throw no(`${address} isn't invited`);
			const added = guests(addGuests, "required").filter(
				({ emailAddress }) => !there.some((guest) => isOf(guest, (emailAddress as Json).address)),
			);
			const kept = there
				.filter((guest) => !gone.some((address) => isOf(guest, address)))
				.map(({ emailAddress, type }) => ({ emailAddress, type }));
			const body = {
				...(title === undefined ? {} : { subject: title }),
				...(timed ? span(args) : {}),
				...(place === undefined ? {} : { location: { displayName: place } }),
				...(text === undefined ? {} : { body: { contentType: "text", content: text } }),
				...(addGuests === undefined && removeGuests === undefined ? {} : { attendees: [...kept, ...added] }),
			};
			graph.going = true;
			return done(await graph.patch(eventAt(eventId), body), "The event is changed");
		},
	},
	respond_to_event: {
		description: "Answers an invitation in the person's name. Outlook sends the answer to who organizes it.",
		schema: takes(
			{
				eventId: EVENT,
				answer: oneOfThese(Object.keys(CALENDAR_ANSWERS), "What the person answers"),
				comment: string("A few words that go along, plain text"),
				timeZone: string("The person's time zone, so that they see in it which event this is"),
			},
			"eventId",
			"answer",
		),
		run: async ({ answer: said, comment, eventId }, graph: Graph) => {
			const how = CALENDAR_ANSWERS[said as keyof typeof CALENDAR_ANSWERS];
			graph.going = true;
			await graph.post(`${eventAt(eventId)}/${how}`, {
				sendResponse: true,
				...(comment === undefined ? {} : { comment }),
			});
			return answer({ done: "The answer is on its way to who organizes it" });
		},
	},
};
