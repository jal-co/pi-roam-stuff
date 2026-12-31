// Accounts as the list, the cards and Cmd+K show them.
import type { Connection } from "../contract.ts";
import type { ServiceId } from "../services.ts";

/** The accounts of each service together, in the order they came. */
export function byService(connections: readonly Connection[]): readonly (readonly Connection[])[] {
	const found = new Map<ServiceId, Connection[]>();
	for (const one of connections) found.set(one.service, [...(found.get(one.service) ?? []), one]);
	return [...found.values()];
}

/** What is wrong with an account, as a text's name. */
export const troubleOf = ({ added, status }: Connection) =>
	status === "again"
		? ("lapsed" as const)
		: status === "failed"
			? ("cantReach" as const)
			: status === "unclaimed"
				? ("isOff" as const)
				: status === "off" && added?.signIn !== "none"
					? ("notSignedIn" as const)
					: undefined;

/** An added service's accounts have names Pi gave them: one alone says nothing its title doesn't. */
export const namesOf = (accounts: readonly Connection[], title: string) =>
	accounts.map(({ name }) => name).filter((name) => name !== "" && name !== title);
