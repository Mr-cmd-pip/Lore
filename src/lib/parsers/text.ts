import type { Aggregates } from "../types";

const STOP = new Set("the and for that this with have you are was but not what all can its it's i'm don't just like get got your they them then than there their will would about from out one has had how who why when were been into too also yes yeah lol".split(" "));
const EMOJI = /\p{Extended_Pictographic}(?:‍\p{Extended_Pictographic}|️)*/gu;
const CUSTOM_EMOJI = /<a?:(\w{2,32}):\d+>/g;

/** Streaming counter for most-used words and emoji. Only counts leave this object; the text itself is never retained. */
export class TextCounter {
  private words = new Map<string, number>();
  private emojis = new Map<string, number>();
  add(text: string) {
    for (const m of text.matchAll(CUSTOM_EMOJI)) this.bump(this.emojis, `:${m[1]}:`);
    const clean = text.replace(CUSTOM_EMOJI, " ").replace(/<[@#&!]+\d+>/g, " ").replace(/https?:\/\/\S+/g, " ");
    for (const m of clean.matchAll(EMOJI)) this.bump(this.emojis, m[0]);
    for (const w of clean.toLowerCase().replace(EMOJI, " ").split(/[^\p{L}\p{N}']+/u)) {
      if (w.length >= 3 && w.length <= 24 && !STOP.has(w) && !/^\d+$/.test(w)) this.bump(this.words, w);
    }
  }
  private bump(m: Map<string, number>, k: string) { m.set(k, (m.get(k) ?? 0) + 1); }
  result(limit = 100): Aggregates {
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
    return { words: top(this.words), emojis: top(this.emojis) };
  }
}
