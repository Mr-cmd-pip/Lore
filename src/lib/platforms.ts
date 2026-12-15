import type { PlatformId, UnitSpec } from "./types";

export interface PlatformMeta {
  label: string;
  accent: string;
  unit: UnitSpec;
  entityNoun: string;
  itemNoun: string;
  /** Where the data comes from, shown verbatim in the UI so claims stay honest. */
  source: string;
  howTo: string;
  /** Cumulative-value steps that count as milestones. */
  steps: number[];
}

const HOUR = 3_600_000;

export const PLATFORMS: Record<PlatformId, PlatformMeta> = {
  spotify: {
    label: "Spotify",
    accent: "#B8F24A",
    unit: { kind: "duration", noun: "minutes" },
    entityNoun: "artists",
    itemNoun: "tracks",
    source: "Extended or account streaming history export (JSON, or the ZIP containing it).",
    howTo: "Spotify → Account → Privacy settings → Download your data → Extended streaming history. Upload the ZIP or its JSON files.",
    steps: [10 * HOUR, 100 * HOUR, 500 * HOUR, 1000 * HOUR],
  },
  discord: {
    label: "Discord",
    accent: "#7B7CFF",
    unit: { kind: "count", noun: "messages" },
    entityNoun: "servers",
    itemNoun: "channels",
    source: "Discord data package (ZIP). Only message timestamps and channel names are read; message text is never stored.",
    howTo: "Discord → User Settings → Data & Privacy → Request all my data. Upload the ZIP when it arrives.",
    steps: [100, 1000, 10000, 100000],
  },
  github: {
    label: "GitHub",
    accent: "#FF7A45",
    unit: { kind: "count", noun: "events" },
    entityNoun: "repositories",
    itemNoun: "activity types",
    source: "GitHub's public events API (about the last 90 days, max 300 events) or a saved copy of that JSON.",
    howTo: "Enter a username to fetch public activity directly from api.github.com, or upload a saved events JSON file.",
    steps: [100, 500, 1000, 5000],
  },
  custom: {
    label: "Custom data",
    accent: "#FFC93C",
    unit: { kind: "count", noun: "rows" },
    entityNoun: "groups",
    itemNoun: "items",
    source: "A CSV you mapped yourself.",
    howTo: "Upload any CSV and choose which columns hold the date, an optional category and an optional number.",
    steps: [100, 1000, 10000, 100000],
  },
};

export const SUPPORTED: PlatformId[] = ["spotify", "discord", "github"];
