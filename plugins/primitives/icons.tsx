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
export const Cross = () => (
	<Drawn>
		<path d="M18 6 6 18M6 6l12 12" />
	</Drawn>
);
