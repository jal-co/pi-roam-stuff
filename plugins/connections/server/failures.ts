// How a request to a built-in service can fail, whoever the provider is.

/** The service refused the access token. */
export class Unauthorized extends Error {}
/** Only a person can sign in again: the provider no longer takes the kept sign-in. */
export class SignInGone extends Error {}
/** The service's own words, or Pi's about it. */
export class ServiceError extends Error {
	readonly code: number | undefined;
	/** Whether it says that nothing was done. */
	readonly sure: boolean;
	constructor(message: string, code?: number, sure = false) {
		super(message);
		this.code = code;
		this.sure = sure;
	}
}
/** It broke off while a mail or a change was going out: nobody knows whether it did. */
export class Unclear extends Error {}
/** Whether a status says for certain that nothing was done. */
export const refused = (status: number) => status >= 400 && status < 500 && status !== 408;
