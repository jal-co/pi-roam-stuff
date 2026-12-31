// Which place an account is shared with, among those where this person may do that.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../messages.ts";
import { Field, Select } from "../primitives.web.ts";
import type { Place } from "./places.ts";

const keyOf = ({ thing, workspace }: Place) => `${workspace} ${thing ?? ""}`;

export function PlaceChoice({
	chosen,
	onChoose,
	places,
}: {
	readonly chosen: Place;
	readonly onChoose: (place: Place) => void;
	readonly places: readonly Place[];
}) {
	const { t } = useMessages(messages);
	return (
		<Field.Root>
			<Field.Label>{t("place")}</Field.Label>
			<Select
				onValueChange={(key) => {
					const place = places.find((one) => keyOf(one) === key);
					if (place) onChoose(place);
				}}
				options={places.map((place) => ({ value: keyOf(place), label: place.name }))}
				value={keyOf(chosen)}
			/>
		</Field.Root>
	);
}
