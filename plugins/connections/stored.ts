// What is stored, and what goes by its name, keeps the name of the plugin this one came from, as Pi Roam keeps data under
// it: the accounts, their rules, the log and what stands in chats. A new name would start each one empty and sign everybody
// out. So Connections itself must be off while this one is on: two plugins can't serve the same names.
import { plugin } from "@earendil-works/pi-roam/v1";

export const connectionsPlugin = plugin("wizards.connections");
