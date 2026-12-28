import { useEffect, useState } from "react";

/** The time, again each minute and as the page is looked at again: a timer stops while a device sleeps. */
export function useNow(): number {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const read = () => setNow(Date.now());
		const timer = setInterval(read, 60_000);
		document.addEventListener("visibilitychange", read);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", read);
		};
	}, []);
	return now;
}
