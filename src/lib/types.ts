export type PlatformId = "spotify" | "discord" | "github" | "netflix" | "chatgpt" | "youtube" | "letterboxd" | "strava" | "custom";

/** Normalized activity record. `ts` is epoch ms (UTC). Units live on the dataset, never mixed across platforms. */
export interface Rec {
  platform: PlatformId;
  ts: number;
  kind: string;
  entity: string; // artist / server / repository / custom group
  item?: string; // track / channel / event type
  value: number; // ms for duration units, 1 (or a user column) for counts
  // optional, platform-specific; undefined means "the export did not say", never "zero"
  album?: string;
  skipped?: boolean;
  commits?: number; // GitHub push events: only when the payload reported it
  lang?: string; // GitHub: only when event metadata included a repository language
  // Strava, all optional and only set when the export gave a valid, unit-proven number (never defaulted to 0)
  dist?: number; // metres
  elev?: number; // metres of elevation gain
  elapsed?: number; // ms
  mv?: boolean; // `value` is true moving time (not the elapsed-time fallback), so dist/value is a real speed
}

export interface Aggregates {
  /** Counts only. Message text is read in memory at import and never stored. */
  words: [string, number][];
  emojis: [string, number][];
  /** From a connected GitHub account (GraphQL): real totals that public event data cannot provide. */
  github?: { commits: number; pullRequests: number; reviews: number; languages: [string, number][]; repos: [string, number][] };
}

export interface FileDiag {
  name: string;
  used: boolean;
  rows: number;
  note?: string;
}

export interface ParseOpts {
  countWords?: boolean;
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
  /** Detected export layout, e.g. "spotify-extended". */
  schema: string;
  /** Count of rows missing an optional field, keyed by field. */
  missing: Record<string, number>;
  files: FileDiag[];
  aggregates?: Aggregates;
}

export interface Parser {
  id: Exclude<PlatformId, "custom">;
  /** Recognises the platform from file structure / fields, never from the file name alone. */
  detect(files: FileEntry[]): boolean;
  parse(files: FileEntry[], opts?: ParseOpts): ParseResult;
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
  schema?: string;
  aggregates?: Aggregates;
}

export interface ImportLog {
  at: number;
  platform: PlatformId;
  files: string[];
  added: number;
  duplicates: number;
  skipped: number;
}
