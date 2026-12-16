"use client";
import { motionValue, type MotionValue } from "motion/react";
import type { ComponentType } from "react";
import type { RecapConfig, Slide, SlideKind, SourceData } from "@/lib/recap";
import { ChapterSlide } from "./chapters";
import { FrameBoxCtx, LevelCtx, MorphBackdrop } from "./motion";
import { ArchetypeSlide, CalendarSlide, DiscoverSlide, DistanceSlide, ElevationSlide, EvolutionSlide, HighlightsSlide, IntroSlide, MilestonesSlide, OverviewSlide, PeakSlide, type SlideProps, Stage, StreakSlide, SummaryCard, TopSlide, TotalSlide, TypesSlide } from "./slides";

/**
 * The one place that decides how a slide is drawn. The live viewer, the studio preview, PNG/PDF snapshots and the video frames
 * all go through `SlideBody`, so a given recap configuration produces the same slide everywhere.
 */
const BODY = { total: TotalSlide, peak: PeakSlide, top: TopSlide, highlights: HighlightsSlide, streak: StreakSlide, discover: DiscoverSlide, evolution: EvolutionSlide, calendar: CalendarSlide, distance: DistanceSlide, elevation: ElevationSlide, types: TypesSlide, archetype: ArchetypeSlide, milestones: MilestonesSlide } as const;

/** Snapshots sit at the end-of-slide state (pattern parallax progress = 1). */
export const STILL: MotionValue<number> = motionValue(1);

export interface BodyArgs { slide: Slide; live: SourceData[]; cfg: RecapConfig; period: string; kinds: Set<SlideKind>; progress: MotionValue<number> }

export function SlideBody({ slide, live, cfg, period, kinds, progress, ratio = 9 / 16, inset = false, animated = true }: BodyArgs & { ratio?: number; inset?: boolean; animated?: boolean }) {
  const common = { all: live, cfg, period, progress };
  if (slide.kind === "intro") return <IntroSlide {...common} />;
  if (slide.kind === "overview") return <OverviewSlide {...common} />;
  if (slide.kind === "summary") return <SummaryCard sources={live} cfg={cfg} period={period} kinds={kinds} ratio={ratio} inset={inset} animated={animated} />;
  if (slide.kind === "chapter") return <ChapterSlide {...common} chapter={slide.chapter!} />;
  const B = BODY[slide.kind] as ComponentType<SlideProps>;
  return <B {...common} s={live.find((s) => s.key === slide.source) ?? live[0]} />;
}

/**
 * A slide as a still image of exactly w×h CSS px. Slides are designed as 9:16 portraits; in other shapes the portrait slide is centred
 * and the backdrop continues to the edges (the summary card re-flows to the full frame instead). `transparent` leaves out the
 * background and backdrop so the video exporter can composite its own animated one.
 */
export function ExportFrame({ cfg, live, slides, index, period, kinds, w, h, backdrop = true, transparent = false }: Omit<BodyArgs, "slide" | "progress"> & { slides: Slide[]; index: number; w: number; h: number; backdrop?: boolean; transparent?: boolean }) {
  const slide = slides[index];
  const portrait = Math.abs(w / h - 9 / 16) < 0.02;
  return (
    <LevelCtx.Provider value="off">
      <Stage cfg={cfg} style={{ width: w, height: h, ...(transparent ? { background: "transparent" } : {}) }}>
        {backdrop && !transparent && <MorphBackdrop index={index} />}
        {slide.kind === "summary" ? (
          <SlideBody slide={slide} live={live} cfg={cfg} period={period} kinds={kinds} progress={STILL} ratio={w / h} animated={false} />
        ) : portrait ? (
          <div className="absolute inset-0" style={{ containerType: "size" }}>
            <SlideBody slide={slide} live={live} cfg={cfg} period={period} kinds={kinds} progress={STILL} />
          </div>
        ) : (
          <FrameBoxCtx.Provider value={{ w, h }}>
            <div className="absolute inset-0" style={{ containerType: "size" }}>
              <SlideBody slide={slide} live={live} cfg={cfg} period={period} kinds={kinds} progress={STILL} />
            </div>
          </FrameBoxCtx.Provider>
        )}
      </Stage>
    </LevelCtx.Provider>
  );
}
