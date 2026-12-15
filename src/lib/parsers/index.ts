import type { FileEntry, Parser, ParseResult, PlatformId } from "../types";
import { discord } from "./discord";
import { github } from "./github";
import { spotify } from "./spotify";

/** Add a platform by adding a parser here; analytics and the viewer need no changes. */
export const PARSERS: Parser[] = [spotify, discord, github];

export function detectPlatform(files: FileEntry[]): Parser | undefined {
  return PARSERS.find((p) => p.detect(files));
}

export function parseFiles(files: FileEntry[]): { platform: PlatformId; result: ParseResult } | undefined {
  const p = detectPlatform(files);
  return p ? { platform: p.id, result: p.parse(files) } : undefined;
}
