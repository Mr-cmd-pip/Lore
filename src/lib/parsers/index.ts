import type { FileEntry, Parser, ParseOpts, ParseResult, PlatformId } from "../types";
import { quality, validateDates, type Quality } from "../diagnostics";
import { discord } from "./discord";
import { github } from "./github";
import { MORE } from "./more";
import { spotify } from "./spotify";

/** Add a platform by adding a parser here; analytics and the viewer need no changes. */
export const PARSERS: Parser[] = [spotify, discord, github, ...MORE];

export function detectPlatform(files: FileEntry[]): Parser | undefined {
  return PARSERS.find((p) => p.detect(files));
}

export function parseFiles(files: FileEntry[], opts?: ParseOpts): { platform: PlatformId; result: ParseResult; quality: Quality } | undefined {
  const p = detectPlatform(files);
  if (!p) return undefined;
  const { result, outOfRange } = validateDates(p.parse(files, opts));
  return { platform: p.id, result, quality: quality(result, outOfRange) };
}
