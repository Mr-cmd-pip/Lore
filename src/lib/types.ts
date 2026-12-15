export type PlatformId = "spotify" | "discord" | "github" | "custom";

/** Normalized activity record. `ts` is epoch ms (UTC). Units live on the dataset, never mixed across platforms. */
export interface Rec {
  platform: PlatformId;
  ts: number;
  kind: string;
  entity: string; // artist / server / repository / custom group
  item?: string; // track / channel / event type
  value: number; // ms for duration units, 1 (or a user column) for counts
}

export interface UnitSpec {
  kind: "duration" | "count";
  noun: string; // "messages", "events", "rows"…
}

export interface FileEntry {
  name: string;
  text: string;
}

export interface ParseResult {
  records: Rec[];
  skipped: number;
  warnings: string[];
}

export interface Parser {
  id: Exclude<PlatformId, "custom">;
  /** Recognises the platform from file structure / fields, never from the file name alone. */
  detect(files: FileEntry[]): boolean;
  parse(files: FileEntry[]): ParseResult;
}

export interface Dataset {
  id: string;
  platform: PlatformId;
  label: string;
  unit: UnitSpec;
  importedAt: number;
  files: string[];
  count: number;
  firstTs: number;
  lastTs: number;
  source: "file" | "api";
}

export interface ImportLog {
  at: number;
  platform: PlatformId;
  files: string[];
  added: number;
  duplicates: number;
  skipped: number;
}
