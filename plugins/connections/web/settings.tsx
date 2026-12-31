// In Pi's settings, a person's and a place's: the way to the page, where everything is.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { ChevronRightIcon } from "../drawn/icons.js";
import { messages } from "../messages.ts";
import { Item } from "../primitives.web.ts";
import { CableIcon } from "./cable-icon.tsx";
import { useConnectionsPage } from "./route.ts";

export function SettingsRow() {
	const { t } = useMessages(messages);
	const page = useConnectionsPage();
	return (
		<div className="font-sans" data-ui="connections">
			<Item.Root asChild variant="outline">
				<a href={page?.href()}>
					<Item.Media>
						<CableIcon />
					</Item.Media>
					<Item.Content>
						<Item.Title>{t("connectorOpen")}</Item.Title>
						<Item.Description>{t("about")}</Item.Description>
					</Item.Content>
					<Item.Actions>
						<ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
					</Item.Actions>
				</a>
			</Item.Root>
		</div>
	);
}
