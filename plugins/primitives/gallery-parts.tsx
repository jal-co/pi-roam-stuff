// What the gallery shows of each part: every variant and state a theme styles, with made-up words in them.
import { type ReactNode, useRef, useState } from "react";
import styles from "./gallery.module.css";
import { Check, Glass, Onward } from "./icons.tsx";
import {
	Alert,
	Badge,
	Button,
	Card,
	Checkbox,
	Collapsible,
	Command,
	Dialog,
	Empty,
	ErrorLine,
	Field,
	HoverCard,
	Input,
	InputGroup,
	Item,
	Kbd,
	Loading,
	Menu,
	Popover,
	Progress,
	Radio,
	Rail,
	Request,
	Select,
	Separator,
	Skeleton,
	Spinner,
	Steps,
	Switch,
	Tabs,
	Textarea,
	Tooltip,
} from "./primitives.web.ts";

const TONES = ["neutral", "information", "positive", "warning", "danger"] as const;

/** An example, over the `data-primitive` names in it and what they say of themselves. */
function Shown({
	names,
	says,
	children,
}: {
	readonly names: string;
	readonly says?: string;
	readonly children: ReactNode;
}) {
	return (
		<div className={styles.shown}>
			<div className={styles.stage}>{children}</div>
			<p className={styles.names}>
				{names.split(" ").map((name) => (
					<code key={name}>{name}</code>
				))}
				{says === undefined ? null : <span>{says}</span>}
			</p>
		</div>
	);
}

export function Buttons() {
	return (
		<>
			<Shown names="button" says="data-variant">
				<Button>Primary</Button>
				<Button variant="secondary">Secondary</Button>
				<Button variant="outline">Outline</Button>
				<Button variant="ghost">Ghost</Button>
				<Button variant="danger">Danger</Button>
				<Button variant="link">Link</Button>
			</Shown>
			<Shown names="button" says="data-size, data-icon-only, :disabled">
				<Button variant="outline">Medium</Button>
				<Button size="small" variant="outline">
					Small
				</Button>
				<Button size="tiny" variant="outline">
					Tiny
				</Button>
				<Button aria-label="Search" iconOnly variant="outline">
					<Glass />
				</Button>
				<Button disabled>Off</Button>
				<Button disabled>
					<Spinner /> Saving
				</Button>
			</Shown>
		</>
	);
}

export function Fields() {
	const [on, setOn] = useState(true);
	const [pick, setPick] = useState("weekly");
	const [sort, setSort] = useState("newest");
	return (
		<>
			<Shown names="field field-label input field-description field-error" says="data-invalid, aria-invalid">
				<Field.Group className={styles.wide}>
					<Field.Root>
						<Field.Label>Name</Field.Label>
						<Input placeholder="Spring sale" />
						<Field.Description>Everyone here sees it.</Field.Description>
					</Field.Root>
					<Field.Root invalid>
						<Field.Label>Address</Field.Label>
						<Input defaultValue="shop example" />
						<Field.Error>An address has no spaces.</Field.Error>
					</Field.Root>
				</Field.Group>
			</Shown>
			<Shown names="textarea input-group input-group-addon select select-value select-icon" says=":disabled">
				<Field.Group className={styles.wide}>
					<Textarea aria-label="Note" defaultValue="It grows with its words." />
					<InputGroup.Root>
						<InputGroup.Addon>
							<Glass />
						</InputGroup.Addon>
						<Input aria-label="Find" placeholder="Find" />
						<InputGroup.Addon align="end">
							<Kbd>F</Kbd>
						</InputGroup.Addon>
					</InputGroup.Root>
					<Select
						label="Sort by"
						onValueChange={setSort}
						options={[
							{ value: "newest", label: "Newest first" },
							{ value: "oldest", label: "Oldest first" },
						]}
						value={sort}
					/>
					<Input aria-label="Turned off" defaultValue="Turned off" disabled />
				</Field.Group>
			</Shown>
			<Shown names="checkbox checkbox-indicator switch switch-thumb" says="data-state, data-size">
				<Field.Group className={styles.wide}>
					<Field.Root orientation="horizontal">
						<Checkbox checked={on} onCheckedChange={setOn} />
						<Field.Label>Tell me by mail</Field.Label>
					</Field.Root>
					<Field.Root orientation="horizontal">
						<Checkbox checked={!on} onCheckedChange={(next) => setOn(!next)} />
						<Field.Label>Tell nobody</Field.Label>
					</Field.Root>
					<Field.Root orientation="horizontal">
						<Switch checked={on} onCheckedChange={setOn} />
						<Field.Label>Show finished work</Field.Label>
					</Field.Root>
					<Field.Root orientation="horizontal">
						<Switch checked={!on} onCheckedChange={(next) => setOn(!next)} size="small" />
						<Field.Label>Hide finished work</Field.Label>
					</Field.Root>
				</Field.Group>
			</Shown>
			<Shown names="field-set field-legend field-group radio-group radio radio-indicator" says="data-state">
				<Field.Set className={styles.wide}>
					<Field.Legend>Send a summary</Field.Legend>
					<Radio.Group onValueChange={setPick} value={pick}>
						{["daily", "weekly"].map((each) => (
							<Field.Root key={each} orientation="horizontal">
								<Radio.Item value={each} />
								<Field.Label>{each === "daily" ? "Every day" : "Every week"}</Field.Label>
							</Field.Root>
						))}
					</Radio.Group>
				</Field.Set>
			</Shown>
		</>
	);
}

export function Overlays() {
	const [asking, setAsking] = useState(false);
	const [old, setOld] = useState(true);
	const [order, setOrder] = useState("name");
	return (
		<>
			<Shown
				names="dialog-overlay dialog-content dialog-corner dialog-close dialog-header dialog-title dialog-description dialog-body dialog-footer"
				says="data-state"
			>
				<Button onClick={() => setAsking(true)} variant="outline">
					Open a dialog
				</Button>
				{asking ? (
					<Dialog.Root onClose={() => setAsking(false)}>
						<Dialog.Content closeLabel="Close">
							<Dialog.Header>
								<Dialog.Title>Rename the map</Dialog.Title>
								<Dialog.Description>Everyone sees the new name.</Dialog.Description>
							</Dialog.Header>
							<Dialog.Body>
								<Field.Root>
									<Field.Label>Name</Field.Label>
									<Input defaultValue="Checkout" />
								</Field.Root>
							</Dialog.Body>
							<Dialog.Footer>
								<Dialog.Close asChild>
									<Button variant="outline">Cancel</Button>
								</Dialog.Close>
								<Button onClick={() => setAsking(false)}>Rename</Button>
							</Dialog.Footer>
						</Dialog.Content>
					</Dialog.Root>
				) : null}
			</Shown>
			<Shown
				names="menu-trigger menu-content menu-label menu-item menu-shortcut menu-checkbox-item menu-radio-item menu-item-indicator menu-separator menu-sub-trigger menu-sub-arrow menu-sub-content"
				says="data-highlighted, data-state, data-variant"
			>
				<Menu.Root>
					<Menu.Trigger asChild>
						<Button variant="outline">Open a menu</Button>
					</Menu.Trigger>
					<Menu.Content align="start">
						<Menu.Label>Map</Menu.Label>
						<Menu.Item>
							Rename <Menu.Shortcut>R</Menu.Shortcut>
						</Menu.Item>
						<Menu.Item disabled>Share</Menu.Item>
						<Menu.CheckboxItem checked={old} onCheckedChange={setOld}>
							Show old ones
						</Menu.CheckboxItem>
						<Menu.Sub>
							<Menu.SubTrigger>Sort by</Menu.SubTrigger>
							<Menu.SubContent>
								<Menu.RadioGroup onValueChange={setOrder} value={order}>
									<Menu.RadioItem value="name">Name</Menu.RadioItem>
									<Menu.RadioItem value="date">Date</Menu.RadioItem>
								</Menu.RadioGroup>
							</Menu.SubContent>
						</Menu.Sub>
						<Menu.Separator />
						<Menu.Item variant="danger">Delete</Menu.Item>
					</Menu.Content>
				</Menu.Root>
			</Shown>
			<Shown names="popover-trigger popover-content popover-title popover-description" says="data-state, data-side">
				<Popover.Root>
					<Popover.Trigger asChild>
						<Button variant="outline">Open a popover</Button>
					</Popover.Trigger>
					<Popover.Content align="start">
						<Popover.Title>Three people here</Popover.Title>
						<Popover.Description>They see each change as you make it.</Popover.Description>
					</Popover.Content>
				</Popover.Root>
			</Shown>
			<Shown names="tooltip-trigger tooltip-content hover-card-trigger hover-card-content" says="data-side">
				<Tooltip.Group>
					<Tooltip.Root>
						<Tooltip.Trigger asChild>
							<Button aria-label="Search" iconOnly variant="outline">
								<Glass />
							</Button>
						</Tooltip.Trigger>
						<Tooltip.Content>
							Search <Kbd>K</Kbd>
						</Tooltip.Content>
					</Tooltip.Root>
				</Tooltip.Group>
				<HoverCard.Root>
					<HoverCard.Trigger asChild>
						<Button variant="link">Rest on this</Button>
					</HoverCard.Trigger>
					<HoverCard.Content>A closer look. Touch never shows it.</HoverCard.Content>
				</HoverCard.Root>
			</Shown>
		</>
	);
}

export function Cards() {
	const [pick, setPick] = useState("tonight");
	return (
		<>
			<Shown
				names="card card-header card-title card-description card-footer"
				says="data-variant, data-size, data-flush"
			>
				<div className={styles.stack}>
					<Card.Root>
						<Card.Header>
							<Card.Title>Orders today</Card.Title>
							<Badge tone="positive">Up</Badge>
						</Card.Header>
						<Card.Description>Forty two, six more than yesterday.</Card.Description>
						<Card.Footer>
							<Button size="small" variant="outline">
								See them
							</Button>
						</Card.Footer>
					</Card.Root>
					<Card.Root size="small" variant="quiet">
						A quiet one, small
					</Card.Root>
					<Card.Root size="small" variant="outline">
						An outline, small
					</Card.Root>
				</div>
			</Shown>
			<Shown names="steps step step-mark step-words" says="data-state">
				<Card.Root className={styles.wide} size="small">
					<Steps.Root>
						<Steps.Step state="done">Read the orders</Steps.Step>
						<Steps.Step busy state="current">
							Move them to the new shop
						</Steps.Step>
						<Steps.Step state="current">Paused here</Steps.Step>
						<Steps.Step state="waiting">Tell the customers</Steps.Step>
					</Steps.Root>
				</Card.Root>
			</Shown>
			<Shown
				names="request request-header request-title request-description request-body request-quote request-footer"
				says="data-code, data-size"
			>
				<Request.Root className={styles.wide}>
					<Request.Header>
						<span>Run a command</span>
						<Badge tone="warning">Waiting for you</Badge>
					</Request.Header>
					<Request.Title>Copy the orders to the new shop?</Request.Title>
					<Request.Description>The old one stays as it is.</Request.Description>
					<Request.Body>
						<Request.Quote aria-label="Command" code>
							shop copy --from old --to new
						</Request.Quote>
						<Request.Footer>
							<Button variant="outline">Don't</Button>
							<Button>Run it</Button>
						</Request.Footer>
					</Request.Body>
				</Request.Root>
			</Shown>
			<Shown names="request request-scroll" says="data-docked, --dock-radius">
				<div className={styles.dock}>
					<Request.Root aria-label="When to move" docked role="region">
						<Request.Title size="small">When should the shop move?</Request.Title>
						<Request.Body>
							<Radio.Group aria-label="When" onValueChange={setPick} value={pick}>
								{["tonight", "monday"].map((each) => (
									<Field.Label key={each}>
										<Field.Root orientation="horizontal">
											<Radio.Item value={each} />
											<span>{each === "tonight" ? "Tonight" : "On Monday"}</span>
										</Field.Root>
									</Field.Label>
								))}
							</Radio.Group>
							<Request.Footer>
								<Button variant="ghost">Skip</Button>
								<Button>Answer</Button>
							</Request.Footer>
						</Request.Body>
					</Request.Root>
					<div className={styles.composer}>Message Pi…</div>
				</div>
			</Shown>
		</>
	);
}

export function Moving() {
	const [tab, setTab] = useState("open");
	// A list picks its first row as it is drawn and scrolls to it, which would open this page halfway down.
	const used = useRef(false);
	const [row, setRow] = useState("");
	const use = () => {
		used.current = true;
	};
	return (
		<>
			<Shown names="tabs tabs-list tabs-trigger tabs-content" says="data-state, data-disabled">
				<Tabs.Root className={styles.wide} onValueChange={setTab} value={tab}>
					<Tabs.List>
						<Tabs.Trigger value="open">Open</Tabs.Trigger>
						<Tabs.Trigger value="done">Done</Tabs.Trigger>
						<Tabs.Trigger disabled value="later">
							Later
						</Tabs.Trigger>
					</Tabs.List>
					<Tabs.Content value="open">Four open.</Tabs.Content>
					<Tabs.Content value="done">Nine done.</Tabs.Content>
				</Tabs.Root>
			</Shown>
			<Shown names="collapsible collapsible-trigger collapsible-content" says="data-state">
				<Collapsible.Root className={styles.wide} defaultOpen>
					<Collapsible.Trigger>What changed</Collapsible.Trigger>
					<Collapsible.Content>Two files, one of them new.</Collapsible.Content>
				</Collapsible.Root>
			</Shown>
			<Shown
				names="command command-search command-input command-list command-group command-item command-item-indicator command-empty"
				says="data-selected, data-disabled"
			>
				<Command.Root
					className={styles.wide}
					label="Maps"
					onFocusCapture={use}
					onPointerEnter={use}
					onValueChange={(next) => {
						if (used.current) setRow(next);
					}}
					value={row}
				>
					<Command.Input placeholder="Find a map" />
					<Command.List>
						<Command.Empty>No map by that name.</Command.Empty>
						<Command.Group heading="Maps">
							<Command.Item checked>Checkout</Command.Item>
							<Command.Item>Orders</Command.Item>
							<Command.Item disabled>Archive</Command.Item>
						</Command.Group>
					</Command.List>
				</Command.Root>
			</Shown>
		</>
	);
}

export function Lists() {
	return (
		<>
			<Shown
				names="item-group item item-media item-content item-title item-description item-actions"
				says="data-variant, data-size"
			>
				<Item.Group className={styles.wide}>
					{(["outline", "muted", "plain"] as const).map((variant) => (
						<Item.Root key={variant} size={variant === "plain" ? "small" : "medium"} variant={variant}>
							<Item.Media>
								<Check />
							</Item.Media>
							<Item.Content>
								<Item.Title>Checkout</Item.Title>
								<Item.Description>Changed today</Item.Description>
							</Item.Content>
							<Item.Actions>
								<Button size="small" variant="outline">
									Open
								</Button>
							</Item.Actions>
						</Item.Root>
					))}
				</Item.Group>
			</Shown>
			<Shown
				names="rail-group rail-label rail-list rail-item rail-row rail-action rail-sub"
				says="data-active, data-size"
			>
				<Rail.Group className={styles.rail}>
					<Rail.Label>Repositories</Rail.Label>
					<Rail.List>
						<Rail.Item>
							<Rail.Row active>
								<Check />
								<span>shop</span>
							</Rail.Row>
							<Rail.Action aria-label="Open shop">
								<Onward />
							</Rail.Action>
							<Rail.Sub>
								<Rail.Item>
									<Rail.Row size="small">
										<span>Fix the login</span>
									</Rail.Row>
								</Rail.Item>
							</Rail.Sub>
						</Rail.Item>
						<Rail.Item>
							<Rail.Row>
								<Check />
								<span>website</span>
							</Rail.Row>
						</Rail.Item>
					</Rail.List>
				</Rail.Group>
			</Shown>
		</>
	);
}

export function States() {
	return (
		<>
			<Shown names="badge" says="data-tone, data-variant">
				{TONES.map((tone) => (
					<Badge key={tone} tone={tone}>
						{tone}
					</Badge>
				))}
				<Badge variant="outline">outline</Badge>
			</Shown>
			<Shown names="alert alert-title alert-description alert-actions" says="data-tone">
				<div className={styles.stack}>
					{TONES.map((tone) => (
						<Alert.Root key={tone} tone={tone}>
							<Alert.Title>{tone}</Alert.Title>
							<Alert.Description>The shop answers slowly.</Alert.Description>
							{tone === "danger" ? (
								<Alert.Actions>
									<Button size="small" variant="outline">
										Try again
									</Button>
								</Alert.Actions>
							) : null}
						</Alert.Root>
					))}
				</div>
			</Shown>
			<Shown names="empty empty-media empty-title empty-description empty-actions">
				<Empty.Root className={styles.wide}>
					<Empty.Media>
						<Glass />
					</Empty.Media>
					<Empty.Title>No maps yet</Empty.Title>
					<Empty.Description>Make one, and it shows up here.</Empty.Description>
					<Empty.Actions>
						<Button size="small">Make a map</Button>
					</Empty.Actions>
				</Empty.Root>
			</Shown>
			<Shown names="loading spinner skeleton progress progress-indicator separator kbd" says="data-tone">
				<div className={styles.stack}>
					<Loading>Reading the maps…</Loading>
					<Skeleton style={{ blockSize: "1rem", inlineSize: "60%" }} />
					<Progress aria-label="Copied" value={40} />
					<Progress aria-label="Disk used" tone="warning" value={85} />
					<Separator />
					<span>
						Press <Kbd>K</Kbd> to search
					</span>
					<ErrorLine text="The maps couldn't be read." />
				</div>
			</Shown>
		</>
	);
}
