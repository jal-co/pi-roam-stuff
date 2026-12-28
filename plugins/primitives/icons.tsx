import type { ReactNode } from "react";

function Drawn({ children }: { readonly children: ReactNode }) {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="2"
			viewBox="0 0 24 24"
		>
			{children}
		</svg>
	);
}

export const Check = () => (
	<Drawn>
		<path d="M20 6 9 17l-5-5" />
	</Drawn>
);
export const Down = () => (
	<Drawn>
		<path d="m6 9 6 6 6-6" />
	</Drawn>
);
export const Onward = () => (
	<Drawn>
		<path d="m9 18 6-6-6-6" />
	</Drawn>
);
export const Glass = () => (
	<Drawn>
		<path d="m21 21-4.34-4.34" />
		<circle cx="11" cy="11" r="8" />
	</Drawn>
);
export const Waits = () => (
	<Drawn>
		<path d="M10.1 2.182a10 10 0 0 1 3.8 0M13.9 21.818a10 10 0 0 1-3.8 0M17.609 3.721a10 10 0 0 1 2.69 2.7M2.182 13.9a10 10 0 0 1 0-3.8M20.279 17.609a10 10 0 0 1-2.7 2.69M21.818 10.1a10 10 0 0 1 0 3.8M3.721 6.391a10 10 0 0 1 2.7-2.69M6.391 20.279a10 10 0 0 1-2.69-2.7" />
	</Drawn>
);
export const Here = () => (
	<Drawn>
		<circle cx="12" cy="12" r="10" />
		<circle cx="12" cy="12" r="1" />
	</Drawn>
);
export const Cross = () => (
	<Drawn>
		<path d="M18 6 6 18M6 6l12 12" />
	</Drawn>
);
