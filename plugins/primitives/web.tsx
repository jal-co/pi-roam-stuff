import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Components, componentOf } from "@earendil-works/pi-roam/v1/web";
import { Button as ButtonPart } from "./button.tsx";
import { DialogRoot } from "./dialog.tsx";
import { ItemIndicator, MenuContent, MenuRoot } from "./menu.tsx";
import { Box, named } from "./named.tsx";
import "./primitives.css";
import { Button, Dialog, Menu, Tabs } from "./primitives.web.ts";
import * as radix from "./radix.js";

export default defineFacet((_host, self) => {
	self.contribute(Components, [
		componentOf(Button, ButtonPart),
		componentOf(Dialog.Root, DialogRoot),
		componentOf(Dialog.Portal, radix.Dialog.Portal),
		componentOf(Dialog.Overlay, named("dialog-overlay", radix.Dialog.Overlay)),
		componentOf(Dialog.Content, named("dialog-content", radix.Dialog.Content)),
		componentOf(Dialog.Header, named("dialog-header", Box)),
		componentOf(Dialog.Footer, named("dialog-footer", Box)),
		componentOf(Dialog.Title, named("dialog-title", radix.Dialog.Title)),
		componentOf(Dialog.Description, named("dialog-description", radix.Dialog.Description)),
		componentOf(Dialog.Close, named("dialog-close", radix.Dialog.Close)),
		componentOf(Menu.Root, MenuRoot),
		componentOf(Menu.Trigger, named("menu-trigger", radix.DropdownMenu.Trigger)),
		componentOf(Menu.Portal, radix.DropdownMenu.Portal),
		componentOf(Menu.Content, named("menu-content", MenuContent)),
		componentOf(Menu.Item, named("menu-item", radix.DropdownMenu.Item)),
		componentOf(Menu.RadioGroup, named("menu-radio-group", radix.DropdownMenu.RadioGroup)),
		componentOf(Menu.RadioItem, named("menu-radio-item", radix.DropdownMenu.RadioItem)),
		componentOf(Menu.ItemIndicator, named("menu-item-indicator", ItemIndicator)),
		componentOf(Menu.Separator, named("menu-separator", radix.DropdownMenu.Separator)),
		componentOf(Tabs.Root, named("tabs-root", radix.Tabs.Root)),
		componentOf(Tabs.List, named("tabs-list", radix.Tabs.List)),
		componentOf(Tabs.Trigger, named("tabs-trigger", radix.Tabs.Trigger)),
		componentOf(Tabs.Content, named("tabs-content", radix.Tabs.Content)),
	]);
});
