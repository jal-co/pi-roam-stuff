// The watches and the remembered pull requests keep the name of the plugin this one came from, as Pi Roam keeps data
// under its name: a new one would drop every running watch. So `atlas.github` must be off while this one is on.
import { plugin } from "@earendil-works/pi-roam/v1";

export const storedPlugin = plugin("atlas.github");
