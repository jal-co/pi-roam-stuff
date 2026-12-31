// A company's directory at Microsoft, Entra ID, once called Active Directory: who works there, for whom, and in which
// teams and groups. Only looking things up: Pi asks Microsoft for no permission to change any of it.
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
	part,
	quoted,
	string,
	takes,
	textIn,
	tidy,
} from "./graph.ts";

type Json = Record<string, unknown>;

const PERSON =
	"id,displayName,mail,userPrincipalName,jobTitle,department,companyName,officeLocation,mobilePhone,businessPhones,accountEnabled,userType";
const GROUP = "id,displayName,description,mail,groupTypes,resourceProvisioningOptions,securityEnabled,visibility";
/** The directory only searches for whoever says that they know the answer may be a moment old. */
const SEARCHING = { ConsistencyLevel: "eventual" };
const WHO = string("The person's id or address. Left out: the person whose account this is");

const personOf = (one: Json): Json =>
	tidy({
		id: one.id,
		name: one.displayName,
		address: one.mail ?? one.userPrincipalName,
		title: one.jobTitle,
		department: one.department,
		company: one.companyName,
		office: one.officeLocation,
		phones: [one.mobilePhone, ...(Array.isArray(one.businessPhones) ? one.businessPhones : [])].filter(Boolean),
		guest: one.userType === "Guest" || undefined,
		switchedOff: one.accountEnabled === false || undefined,
	});
const groupOf = (one: Json): Json => {
	const has = (list: unknown, word: string) => Array.isArray(list) && list.includes(word);
	return tidy({
		id: one.id,
		name: one.displayName,
		about: one.description,
		address: one.mail,
		kind: has(one.resourceProvisioningOptions, "Team")
			? "team"
			: has(one.groupTypes, "Unified")
				? "Microsoft 365 group"
				: one.securityEnabled
					? "security group"
					: "group",
		visibility: one.visibility,
	});
};

/** `fields` that hold these words. Quotes would end the search. */
const searchFor = (words: unknown, ...fields: string[]) => {
	const text = String(words).replace(/["\\]/g, " ").trim();
	if (text === "") throw new ServiceError("Say what to search for", undefined, true);
	return fields.map((field) => `"${field}:${text}"`).join(" OR ");
};

/** Where a person is found: some sign in with another address than their mail goes to. */
async function at(personId: unknown, graph: Graph): Promise<string> {
	if (personId === undefined) return "/me";
	if (!String(personId).includes("@")) return `/users/${part(personId)}`;
	const same = quoted(personId);
	const [found] = listIn(
		await graph.get("/users", { $filter: `mail eq ${same} or userPrincipalName eq ${same}`, $select: "id" }),
	);
	if (!found) throw new ServiceError("Nobody in the directory has this address", undefined, true);
	return `/users/${part(found.id)}`;
}

export const DIRECTORY: GraphTools = {
	search_people: {
		description: "People in the company's directory by name or address, with their job, department and office.",
		schema: takes({ query: string("A name or the start of one, or an address"), limit: LIMIT, next: NEXT }, "query"),
		run: async (args, graph) => {
			const $search = searchFor(args.query, "displayName", "mail", "userPrincipalName");
			const query = { $search, $select: PERSON, $count: "true", $top: limitOf(args) };
			const found = await graph.page("/users", query, args.next, SEARCHING);
			return answer({ people: listIn(found).map(personOf), ...nextOf("/users", found) });
		},
	},
	get_person: {
		description: "One person with their manager.",
		schema: takes({ personId: WHO }),
		run: async ({ personId }, graph) => {
			const path = await at(personId, graph);
			const [person, manager] = await Promise.all([
				graph.get(path, { $select: PERSON }),
				// Whoever is at the top has none.
				graph
					.get(`${path}/manager`, { $select: PERSON })
					.catch((error: unknown) => {
						if (error instanceof ServiceError && error.code === 404) return undefined;
						throw error;
					}),
			]);
			return answer({ ...personOf(person), ...(manager ? { manager: personOf(manager) } : {}) });
		},
	},
	list_direct_reports: {
		description: "Who works directly for a person.",
		schema: takes({ personId: WHO, next: NEXT }),
		run: async ({ next, personId }, graph) => {
			const path = `${await at(personId, graph)}/directReports`;
			const found = await graph.page(path, { $select: PERSON, $top: 100 }, next);
			return answer({ people: listIn(found).map(personOf), ...nextOf(path, found) });
		},
	},
	list_person_groups: {
		description: "The groups and teams a person is in.",
		schema: takes({ personId: WHO, next: NEXT }),
		run: async ({ next, personId }, graph) => {
			const path = `${await at(personId, graph)}/memberOf`;
			const found = await graph.page(path, { $top: 100 }, next);
			const groups = listIn(found).filter((one) => textIn(one["@odata.type"]) === "#microsoft.graph.group");
			return answer({ groups: groups.map(groupOf), ...nextOf(path, found) });
		},
	},
	list_my_teams: {
		description: "The teams in Microsoft Teams that the person whose account this is belongs to.",
		schema: takes({}),
		run: async (_args, graph) => {
			const found = await graph.get("/me/joinedTeams", { $select: "id,displayName,description" });
			const teams = listIn(found).map(({ description, displayName, id }) =>
				tidy({ id, name: displayName, about: description }),
			);
			return answer({ teams });
		},
	},
	search_groups: {
		description: "Groups and teams in the company by name.",
		schema: takes({ query: string("The name or the start of it"), limit: LIMIT, next: NEXT }, "query"),
		run: async (args, graph) => {
			const query = {
				$search: searchFor(args.query, "displayName"),
				$select: GROUP,
				$count: "true",
				$top: limitOf(args),
			};
			const found = await graph.page("/groups", query, args.next, SEARCHING);
			return answer({ groups: listIn(found).map(groupOf), ...nextOf("/groups", found) });
		},
	},
	list_group_members: {
		description: "Who is in a group or a team.",
		schema: takes({ groupId: string("The group's or team's id"), next: NEXT }, "groupId"),
		run: async ({ groupId, next }, graph) => {
			const path = `/groups/${part(groupId)}/members`;
			const found = await graph.page(path, { $top: 100 }, next);
			const all = listIn(found);
			const isGroup = (one: Json) => isRecord(one) && one["@odata.type"] === "#microsoft.graph.group";
			return answer({
				...tidy({ groups: all.filter(isGroup).map(groupOf) }),
				people: all.filter((one) => one["@odata.type"] === "#microsoft.graph.user").map(personOf),
				...nextOf(path, found),
			});
		},
	},
};
