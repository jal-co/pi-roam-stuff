// What fields, choices, popovers, lists and messages promise a plugin that draws them bare.
import assert from "node:assert/strict";
import { it } from "node:test";
import { PHONE } from "@earendil-works/pi-roam/v1/testing";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { screen, waitFor } from "@testing-library/dom";
import { type ReactElement, useState } from "react";
import {
	Badge,
	Button,
	Checkbox,
	Collapsible,
	Command,
	ErrorLine,
	Field,
	Input,
	InputGroup,
	Loading,
	Menu,
	Popover,
	Progress,
	Radio,
	Rail,
	Select,
	Switch,
	Textarea,
	Tooltip,
} from "../primitives.web.ts";

async function drawn(what: ReactElement, viewport?: typeof PHONE) {
	const page = await componentPage({ builtIns: ["things"], viewport });
	page.render(what);
	await waitFor(() => assert.ok(document.querySelector("#root [data-primitive]")));
	return page;
}
const focused = (element: Element) =>
	waitFor(() => assert.ok(document.activeElement === element, document.activeElement?.outerHTML));
const describing = (element: Element) =>
	(element.getAttribute("aria-describedby") ?? "")
		.split(" ")
		.map((id) => document.getElementById(id)?.textContent)
		.join(" ");

function Name() {
	const [name, setName] = useState("");
	const wrong = name === "x" ? "Too short." : undefined;
	return (
		<Field.Root invalid={wrong !== undefined}>
			<Field.Label>Name</Field.Label>
			<Input onChange={(event) => setName(event.target.value)} value={name} />
			<Field.Description>Everyone sees it.</Field.Description>
			<Field.Error>{wrong}</Field.Error>
		</Field.Root>
	);
}

it("ties a field's label, description and error to its control", async () => {
	const page = await drawn(<Name />);
	const input = screen.getByRole("textbox", { name: "Name" });
	await waitFor(() => assert.equal(describing(input), "Everyone sees it."));
	assert.equal(input.getAttribute("aria-invalid"), null);
	await page.user.click(screen.getByText("Name"));
	await focused(input);
	await page.user.type(input, "x");
	await waitFor(() => assert.equal(describing(input), "Everyone sees it. Too short."));
	assert.equal(input.getAttribute("aria-invalid"), "true");
	assert.equal(screen.getByRole("alert").textContent, "Too short.");
	await page.user.type(input, "y");
	await waitFor(() => assert.equal(describing(input), "Everyone sees it."));
});

function Choices() {
	const [kept, setKept] = useState(false);
	const [on, setOn] = useState(false);
	const [size, setSize] = useState("small");
	return (
		<>
			<Field.Root orientation="horizontal">
				<Checkbox checked={kept} onCheckedChange={setKept} />
				<Field.Label>Keep it</Field.Label>
			</Field.Root>
			<Field.Root orientation="horizontal">
				<Switch checked={on} onCheckedChange={setOn} />
				<Field.Label>Alerts</Field.Label>
			</Field.Root>
			<Field.Root>
				<Field.Label>Size</Field.Label>
				<Radio.Group onValueChange={setSize} value={size}>
					{["small", "large"].map((each) => (
						<Field.Root key={each} orientation="horizontal">
							<Radio.Item value={each} />
							<Field.Label>{each}</Field.Label>
						</Field.Root>
					))}
				</Radio.Group>
			</Field.Root>
		</>
	);
}

it("checks a box, a switch and a radio by their labels and by keyboard", async () => {
	const page = await drawn(<Choices />);
	await page.user.click(screen.getByText("Keep it"));
	await screen.findByRole("checkbox", { name: "Keep it", checked: true });
	screen.getByRole("switch", { name: "Alerts", checked: false }).focus();
	await page.user.keyboard(" ");
	await screen.findByRole("switch", { name: "Alerts", checked: true });
	assert.ok(screen.getByRole("radiogroup", { name: "Size" }));
	await page.user.click(screen.getByText("large"));
	await screen.findByRole("radio", { name: "large", checked: true });
	screen.getByRole("radio", { name: "small", checked: false });
});

function Sort({ onPick }: { readonly onPick: (value: string) => void }) {
	return (
		<Field.Root>
			<Field.Label>Sort by</Field.Label>
			<Select
				onValueChange={onPick}
				options={[
					{ value: "new", label: "Newest" },
					{ value: "old", label: "Oldest" },
				]}
				value="new"
			/>
		</Field.Root>
	);
}

it("says what a select chooses and what is chosen, and picks another", async () => {
	const picked: string[] = [];
	const page = await drawn(<Sort onPick={(value) => picked.push(value)} />);
	const select = screen.getByRole("button", { name: "Sort by Newest" });
	select.focus();
	await page.user.keyboard("{Enter}");
	await focused(await screen.findByRole("menuitemradio", { name: "Newest", checked: true }));
	await page.user.keyboard("{ArrowDown}");
	await focused(screen.getByRole("menuitemradio", { name: "Oldest" }));
	await page.user.keyboard("{Enter}");
	await waitFor(() => assert.deepEqual(picked, ["old"]));
	await focused(select);
});

function Details({ onChange }: { readonly onChange: (open: boolean) => void }) {
	const [open, setOpen] = useState(false);
	return (
		<Popover.Root
			onOpenChange={(next) => {
				onChange(next);
				setOpen(next);
			}}
			open={open}
		>
			<Popover.Trigger asChild>
				<Button>Details</Button>
			</Popover.Trigger>
			<Popover.Content aria-label="Details">
				<Input aria-label="Name" />
			</Popover.Content>
		</Popover.Root>
	);
}

it("closes a popover its plugin holds open on Back and on Escape, and returns the focus", async () => {
	history.pushState(history.state, "", "#further");
	const changes: boolean[] = [];
	const page = await drawn(<Details onChange={(open) => changes.push(open)} />);
	const trigger = screen.getByRole("button", { name: "Details" });
	for (const leave of [() => page.user.keyboard("{Escape}"), () => history.back()]) {
		changes.length = 0;
		await page.user.click(trigger);
		await focused(await screen.findByRole("textbox", { name: "Name" }));
		await leave();
		await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
		assert.deepEqual(changes, [true, false]);
		await focused(trigger);
	}
});

it("describes a button by its tooltip on focus, alone or in a group", async () => {
	const tip = (name: string) => (
		<Tooltip.Root>
			<Tooltip.Trigger asChild>
				<Button>{name}</Button>
			</Tooltip.Trigger>
			<Tooltip.Content>{name} the map</Tooltip.Content>
		</Tooltip.Root>
	);
	const page = await drawn(
		<>
			{tip("Save")}
			<Tooltip.Group>{tip("Copy")}</Tooltip.Group>
		</>,
	);
	for (const name of ["Save", "Copy"]) {
		await page.user.tab();
		const button = screen.getByRole("button", { name });
		await focused(button);
		await waitFor(() => assert.equal(describing(button), `${name} the map`));
	}
});

it("finds and picks in a list to search", async () => {
	const picked: string[] = [];
	const page = await drawn(
		<Command.Root label="Maps">
			<Command.Input placeholder="Find" />
			<Command.List>
				<Command.Empty>No such map</Command.Empty>
				<Command.Group heading="Maps">
					<Command.Item onSelect={() => picked.push("billing")}>Billing</Command.Item>
					<Command.Item checked onSelect={() => picked.push("orders")}>
						Orders
					</Command.Item>
				</Command.Group>
			</Command.List>
		</Command.Root>,
	);
	const find = screen.getByRole("combobox");
	await page.user.type(find, "ord");
	await waitFor(() => assert.equal(screen.getAllByRole("option").length, 1));
	assert.equal(getComputedStyle(screen.getByRole("option")).opacity, "1");
	await page.user.keyboard("{Enter}");
	assert.deepEqual(picked, ["orders"]);
	await page.user.type(find, "zz");
	await screen.findByText("No such map");
});

function Checks() {
	const [on, setOn] = useState(true);
	return (
		<Menu.Root>
			<Menu.Trigger>View</Menu.Trigger>
			<Menu.Content>
				<Menu.CheckboxItem checked={on} onCheckedChange={setOn} onSelect={(event) => event.preventDefault()}>
					Labels
				</Menu.CheckboxItem>
				<Menu.Sub>
					<Menu.SubTrigger>More</Menu.SubTrigger>
					<Menu.SubContent>
						<Menu.Item>Export</Menu.Item>
					</Menu.SubContent>
				</Menu.Sub>
			</Menu.Content>
		</Menu.Root>
	);
}

it("keeps a menu open for a check, and opens its submenu by keyboard", async () => {
	const page = await drawn(<Checks />);
	await page.user.click(screen.getByRole("button", { name: "View" }));
	await page.user.click(await screen.findByRole("menuitemcheckbox", { name: "Labels", checked: true }));
	await screen.findByRole("menuitemcheckbox", { name: "Labels", checked: false });
	await page.user.keyboard("{ArrowDown}");
	await focused(screen.getByRole("menuitem", { name: "More" }));
	await page.user.keyboard("{ArrowRight}");
	await focused(await screen.findByRole("menuitem", { name: "Export" }));
});

it("says what is under way and what failed, and nothing when nothing did", async () => {
	await drawn(
		<>
			<Loading>Reading the maps</Loading>
			<ErrorLine text={undefined} />
			<Progress aria-label="Copied" value={140} />
			<Badge tone="danger">Failed</Badge>
		</>,
	);
	assert.equal(screen.getByText("Reading the maps").role, "status");
	assert.ok(document.querySelector('[data-primitive="alert"]') === null);
	assert.equal(screen.getByRole("progressbar", { name: "Copied" }).getAttribute("aria-valuenow"), "100");
	assert.equal(screen.getByText("Failed").dataset.tone, "danger");
});

it("folds and unfolds by keyboard", async () => {
	const page = await drawn(
		<Collapsible.Root>
			<Collapsible.Trigger>Older</Collapsible.Trigger>
			<Collapsible.Content>Orders</Collapsible.Content>
		</Collapsible.Root>,
	);
	assert.ok(screen.queryByText("Orders") === null);
	await page.user.tab();
	await page.user.keyboard("{Enter}");
	await screen.findByText("Orders");
	assert.equal(screen.getByRole("button", { name: "Older" }).getAttribute("aria-expanded"), "true");
});

it("gives fingers 44 pixels and fields the letters iOS doesn't zoom into", async () => {
	await drawn(
		<>
			<Input aria-label="Name" />
			<Textarea aria-label="Notes" />
			<InputGroup.Root data-testid="group">
				<Input aria-label="Find" />
				<InputGroup.Addon align="end">
					<Button size="tiny">Clear</Button>
				</InputGroup.Addon>
			</InputGroup.Root>
			<Rail.Row>Usage</Rail.Row>
			<Select label="Sort" onValueChange={() => {}} options={[]} placeholder="None" value="" />
		</>,
		PHONE,
	);
	const tall = [
		screen.getByRole("textbox", { name: "Name" }),
		screen.getByTestId("group"),
		...screen.getAllByRole("button"),
	];
	for (const each of tall) assert.ok(each.getBoundingClientRect().height >= 44, each.outerHTML);
	for (const each of screen.getAllByRole("textbox")) assert.equal(getComputedStyle(each).fontSize, "16px");
	assert.ok(screen.getByRole("button", { name: "Sort: None" }));
});
