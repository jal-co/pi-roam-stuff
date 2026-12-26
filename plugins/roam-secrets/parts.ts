// What another plugin's page of secrets (1Password's) places or replaces.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { plugin } from "@earendil-works/pi-roam/v1/web";

const roamSecrets = plugin("roam.secrets");

/** The sidebar's entry. */
export const Entry = roamSecrets.component<{ readonly root: WorkspaceId }>("entry");

/** The secrets typed in for agents, under a heading. Nothing while there is none. */
export const SavedListPart = roamSecrets.component<Record<never, never>>("saved-list");
