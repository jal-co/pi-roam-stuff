// Servers that only take apps registered there by hand, without a network.
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import type { AddressInfo } from "node:net";

export interface AppServer {
	readonly resource: string;
	/** Where it says who signs people in: not all have that under the server's own path. */
	readonly about: string;
	readonly issuer: string;
	readonly authorize: string;
	readonly token: string;
	readonly methods: readonly string[];
	readonly scopes: readonly string[];
}

export class FakeApps {
	/** What came to get a token, with the ID and secret from the header where they stood there. */
	readonly exchanged: { readonly form: URLSearchParams; readonly basic: string | undefined }[] = [];
	readonly #servers: readonly AppServer[];
	readonly #real = https.request;
	#server: http.Server | undefined;

	constructor(servers: readonly AppServer[]) {
		this.#servers = servers;
	}

	async install() {
		this.#server = http.createServer((request, response) => void this.#serve(request, response));
		await new Promise<void>((resolve) => this.#server!.listen(0, "127.0.0.1", resolve));
		this.#server.unref();
		const { port } = this.#server.address() as AddressInfo;
		https.request = ((url: URL, { lookup: _lookup, ...options }: http.RequestOptions, done: () => void) =>
			http.request(
				{
					...options,
					host: "127.0.0.1",
					port,
					path: `${url.pathname}${url.search}`,
					headers: { ...(options.headers as http.OutgoingHttpHeaders), "x-host": url.host },
				},
				done,
			)) as unknown as typeof https.request;
	}
	uninstall() {
		https.request = this.#real;
		this.#server?.closeAllConnections();
		this.#server?.close();
	}

	async #serve(request: IncomingMessage, response: ServerResponse) {
		let body = "";
		for await (const chunk of request) body += String(chunk);
		const at = `https://${String(request.headers["x-host"])}${request.url}`;
		const json = (value: unknown, status = 200, headers: Record<string, string> = {}) =>
			void response.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(value));
		for (const { about, authorize, issuer, methods, resource, scopes, token } of this.#servers) {
			if (at === about) return json({ resource, authorization_servers: [issuer], scopes_supported: scopes });
			if (at === `${issuer}/.well-known/oauth-authorization-server`)
				return json({
					issuer,
					authorization_endpoint: authorize,
					token_endpoint: token,
					response_types_supported: ["code"],
					code_challenge_methods_supported: ["S256"],
					token_endpoint_auth_methods_supported: methods,
				});
			if (at === token) {
				const basic = request.headers.authorization?.replace("Basic ", "");
				this.exchanged.push({
					form: new URLSearchParams(body),
					basic: basic && Buffer.from(basic, "base64").toString(),
				});
				return json({ access_token: "token", token_type: "Bearer", refresh_token: "more" });
			}
			if (!at.includes("/.well-known/") && new URL(at).host === new URL(resource).host)
				return json({}, 401, { "www-authenticate": `Bearer resource_metadata="${about}"` });
		}
		return json({}, 404);
	}
}
