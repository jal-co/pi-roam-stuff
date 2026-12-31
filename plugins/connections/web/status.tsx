import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../messages.ts";

export function ConnectionsStatus() {
	const { t } = useMessages(messages);
	return t("about");
}
