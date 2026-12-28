import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { appView, Components, command, componentOf, pageHold } from "@earendil-works/pi-roam/v1/web";
import { CardRoot, RequestQuote, RequestRoot, RequestTitle, StepMark, StepRow } from "./cards.tsx";
import { DialogContent, DialogRoot } from "./dialog.tsx";
import * as show from "./display.tsx";
import * as float from "./floating.tsx";
import * as form from "./form.tsx";
import { Gallery, GalleryApp, GalleryCommand, OpenGallery } from "./gallery.tsx";
import { Glass } from "./icons.tsx";
import * as menu from "./menu.tsx";
import { messages } from "./messages.ts";
import { box, named } from "./named.tsx";
import * as part from "./primitives.web.ts";
import "./primitives.css";
import "./fields.css";
import "./display.css";
import "./cards.css";
import * as radix from "./radix.js";

export default defineFacet((_host, self) => {
	self.contribute(Components, [
		componentOf(part.Button, form.ButtonPart),

		componentOf(part.Field.Root, form.FieldRoot),
		componentOf(part.Field.Label, form.FieldLabel),
		componentOf(part.Field.Description, form.FieldDescription),
		componentOf(part.Field.Error, form.FieldError),
		componentOf(part.Field.Group, box("field-group", "div")),
		componentOf(part.Field.Set, box("field-set", "fieldset")),
		componentOf(part.Field.Legend, box("field-legend", "legend")),
		componentOf(part.Input, form.InputPart),
		componentOf(part.Textarea, form.TextareaPart),
		componentOf(part.InputGroup.Root, box("input-group", "div", { role: "group" })),
		componentOf(part.InputGroup.Addon, form.InputGroupAddon),
		componentOf(part.Checkbox, form.CheckboxPart),
		componentOf(part.Switch, form.SwitchPart),
		componentOf(part.Radio.Group, form.RadioGroupPart),
		componentOf(part.Radio.Item, form.RadioItem),
		componentOf(part.Select, form.SelectPart),

		componentOf(part.Dialog.Root, DialogRoot),
		componentOf(part.Dialog.Content, DialogContent),
		componentOf(part.Dialog.Header, box("dialog-header", "div")),
		componentOf(part.Dialog.Title, named("dialog-title", radix.Dialog.Title)),
		componentOf(part.Dialog.Description, named("dialog-description", radix.Dialog.Description)),
		componentOf(part.Dialog.Body, box("dialog-body", "div")),
		componentOf(part.Dialog.Footer, box("dialog-footer", "div")),
		componentOf(part.Dialog.Close, named("dialog-close", radix.Dialog.Close)),

		componentOf(part.Menu.Root, menu.MenuRoot),
		componentOf(part.Menu.Trigger, named("menu-trigger", radix.DropdownMenu.Trigger)),
		componentOf(part.Menu.Content, menu.MenuContent),
		componentOf(part.Menu.Item, menu.MenuItem),
		componentOf(part.Menu.CheckboxItem, menu.MenuCheckboxItem),
		componentOf(part.Menu.RadioGroup, named("menu-radio-group", radix.DropdownMenu.RadioGroup)),
		componentOf(part.Menu.RadioItem, menu.MenuRadioItem),
		componentOf(part.Menu.Label, named("menu-label", radix.DropdownMenu.Label)),
		componentOf(part.Menu.Separator, named("menu-separator", radix.DropdownMenu.Separator)),
		componentOf(part.Menu.Shortcut, box("menu-shortcut", "span")),
		componentOf(part.Menu.Sub, radix.DropdownMenu.Sub),
		componentOf(part.Menu.SubTrigger, menu.MenuSubTrigger),
		componentOf(part.Menu.SubContent, menu.MenuSubContent),

		componentOf(part.Popover.Root, float.PopoverRoot),
		componentOf(part.Popover.Trigger, named("popover-trigger", radix.Popover.Trigger)),
		componentOf(part.Popover.Anchor, named("popover-anchor", radix.Popover.Anchor)),
		componentOf(part.Popover.Content, float.PopoverContent),
		componentOf(part.Popover.Title, box("popover-title", "div")),
		componentOf(part.Popover.Description, box("popover-description", "p")),
		componentOf(part.Tooltip.Root, float.TooltipRoot),
		componentOf(part.Tooltip.Trigger, named("tooltip-trigger", radix.Tooltip.Trigger)),
		componentOf(part.Tooltip.Content, float.TooltipContent),
		componentOf(part.Tooltip.Group, float.TooltipGroup),
		componentOf(part.HoverCard.Root, float.HoverCardRoot),
		componentOf(part.HoverCard.Trigger, named("hover-card-trigger", radix.HoverCard.Trigger)),
		componentOf(part.HoverCard.Content, float.HoverCardContent),

		componentOf(part.Tabs.Root, named("tabs", radix.Tabs.Root)),
		componentOf(part.Tabs.List, named("tabs-list", radix.Tabs.List)),
		componentOf(part.Tabs.Trigger, named("tabs-trigger", radix.Tabs.Trigger)),
		componentOf(part.Tabs.Content, named("tabs-content", radix.Tabs.Content)),
		componentOf(part.Collapsible.Root, named("collapsible", radix.Collapsible.Root)),
		componentOf(part.Collapsible.Trigger, named("collapsible-trigger", radix.Collapsible.Trigger)),
		componentOf(part.Collapsible.Content, named("collapsible-content", radix.Collapsible.Content)),
		componentOf(part.Command.Root, named("command", radix.Command)),
		componentOf(part.Command.Input, show.CommandInput),
		componentOf(part.Command.List, named("command-list", radix.Command.List)),
		componentOf(part.Command.Empty, named("command-empty", radix.Command.Empty)),
		componentOf(part.Command.Group, named("command-group", radix.Command.Group)),
		componentOf(part.Command.Item, show.CommandItem),

		componentOf(part.Item.Group, box("item-group", "div", { role: "list" })),
		componentOf(part.Item.Root, show.ItemRoot),
		componentOf(part.Item.Media, box("item-media", "div")),
		componentOf(part.Item.Content, box("item-content", "div")),
		componentOf(part.Item.Title, box("item-title", "div")),
		componentOf(part.Item.Description, box("item-description", "p")),
		componentOf(part.Item.Actions, box("item-actions", "div")),
		componentOf(part.Card.Root, CardRoot),
		componentOf(part.Card.Header, box("card-header", "div")),
		componentOf(part.Card.Title, box("card-title", "div")),
		componentOf(part.Card.Description, box("card-description", "div")),
		componentOf(part.Card.Footer, box("card-footer", "div")),
		componentOf(part.Request.Root, RequestRoot),
		componentOf(part.Request.Header, box("request-header", "div")),
		componentOf(part.Request.Title, RequestTitle),
		componentOf(part.Request.Description, box("request-description", "div")),
		componentOf(part.Request.Body, box("request-body", "div")),
		componentOf(part.Request.Quote, RequestQuote),
		componentOf(part.Request.Footer, box("request-footer", "div")),
		componentOf(part.Steps.Root, box("steps", "ol")),
		componentOf(part.Steps.Step, StepRow),
		componentOf(part.Steps.Mark, StepMark),
		componentOf(part.Rail.Group, box("rail-group", "div")),
		componentOf(part.Rail.Label, box("rail-label", "div")),
		componentOf(part.Rail.List, box("rail-list", "ul")),
		componentOf(part.Rail.Item, box("rail-item", "li")),
		componentOf(part.Rail.Row, show.RailRow),
		componentOf(part.Rail.Action, box("rail-action", "button", { type: "button" })),
		componentOf(part.Rail.Sub, box("rail-sub", "ul")),

		componentOf(part.Badge, show.BadgePart),
		componentOf(part.Alert.Root, show.AlertRoot),
		componentOf(part.Alert.Title, box("alert-title", "div")),
		componentOf(part.Alert.Description, box("alert-description", "div")),
		componentOf(part.Alert.Actions, box("alert-actions", "div")),
		componentOf(part.ErrorLine, show.ErrorLinePart),
		componentOf(part.Empty.Root, box("empty", "div")),
		componentOf(part.Empty.Media, box("empty-media", "div")),
		componentOf(part.Empty.Title, box("empty-title", "div")),
		componentOf(part.Empty.Description, box("empty-description", "div")),
		componentOf(part.Empty.Actions, box("empty-actions", "div")),
		componentOf(part.Loading, show.LoadingPart),
		componentOf(part.Spinner, show.SpinnerPart),
		componentOf(part.Skeleton, box("skeleton", "div", { "aria-hidden": true })),
		componentOf(part.Progress, show.ProgressPart),
		componentOf(part.Separator, show.SeparatorPart),
		componentOf(part.Kbd, box("kbd", "kbd")),
	]);
	self.contribute(Translations, messages.translations);
	appView(self, {
		id: GalleryApp,
		title: messages.message("title"),
		icon: Glass,
		component: Gallery,
		listed: false,
	});
	command(self, OpenGallery);
	pageHold(self, GalleryCommand);
});
