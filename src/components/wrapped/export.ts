import { toPng } from "html-to-image";

export const FORMATS = {
  story: { label: "Story 9:16", w: 1080, h: 1920 },
  square: { label: "Square 1:1", w: 1080, h: 1080 },
  landscape: { label: "Landscape 16:9", w: 1920, h: 1080 },
} as const;
export type FormatId = keyof typeof FORMATS;

export async function downloadPng(node: HTMLElement, w: number, h: number, name: string) {
  await document.fonts.ready;
  const url = await toPng(node, { width: w, height: h, pixelRatio: 1, cacheBust: true });
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
