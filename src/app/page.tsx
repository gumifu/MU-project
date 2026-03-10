"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const THEME_KEY = "mu-theme";
type Theme = "dark" | "light";

const PORTRAIT_BASE = "https://assets.codepen.io/16327/portrait-number-";
const CARD_IMAGES = [
  `${PORTRAIT_BASE}01.png`,
  `${PORTRAIT_BASE}02.png`,
  `${PORTRAIT_BASE}03.png`,
  `${PORTRAIT_BASE}04.png`,
  `${PORTRAIT_BASE}05.png`,
  `${PORTRAIT_BASE}06.png`,
  `${PORTRAIT_BASE}07.png`,
  `${PORTRAIT_BASE}01.png`,
  `${PORTRAIT_BASE}02.png`,
  `${PORTRAIT_BASE}03.png`,
  `${PORTRAIT_BASE}04.png`,
  `${PORTRAIT_BASE}05.png`,
  `${PORTRAIT_BASE}06.png`,
  `${PORTRAIT_BASE}07.png`,
];
const SPACING = 0.1;
const SCROLL_END = 3000;
// 各カードが中央で scale 1 になるタイムライン位置（0.5, 0.6, 0.7, ...）
const CARD_CENTER_PHASE = 0.5;

/** カードが「微妙なサイズ」で止まらないよう、常に中央・等倍の位置にスナップ */
function snapToCardCenter(offset: number): number {
  return Math.round((offset - CARD_CENTER_PHASE) / SPACING) * SPACING + CARD_CENTER_PHASE;
}

function buildSeamlessLoop(
  items: HTMLElement[],
  spacing: number,
  animateFunc: (el: HTMLElement) => gsap.core.Timeline
) {
  const overlap = Math.ceil(1 / spacing);
  const startTime = items.length * spacing + 0.5;
  const loopTime = (items.length + overlap) * spacing + 1;
  const rawSequence = gsap.timeline({ paused: true });
  const seamlessLoop = gsap.timeline({ paused: true, repeat: -1 });

  const l = items.length + overlap * 2;
  for (let i = 0; i < l; i++) {
    const index = i % items.length;
    const time = i * spacing;
    rawSequence.add(animateFunc(items[index]), time);
  }

  rawSequence.time(startTime);
  seamlessLoop
    .to(rawSequence, {
      time: loopTime,
      duration: loopTime - startTime,
      ease: "none",
    })
    .fromTo(
      rawSequence,
      { time: overlap * spacing + 1 },
      {
        time: startTime,
        duration: startTime - (overlap * spacing + 1),
        immediateRender: false,
        ease: "none",
      }
    );

  return seamlessLoop;
}

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export default function Home() {
  const [theme, setTheme] = useState<Theme>("dark");
  const galleryRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLUListElement>(null);
  const iterationRef = useRef(0);

  useEffect(() => {
    const id = setTimeout(() => setTheme(getInitialTheme()), 0);
    return () => clearTimeout(id);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") localStorage.setItem(THEME_KEY, next);
      return next;
    });
  }, []);
  const playheadRef = useRef({ offset: 0 });
  const seamlessLoopRef = useRef<gsap.core.Timeline | null>(null);
  const scrubRef = useRef<gsap.core.Tween | null>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const startXRef = useRef(0);
  const startOffsetRef = useRef(0);
  const isDraggingRef = useRef(false);

  const scrollToOffset = useCallback((offset: number) => {
    const seamlessLoop = seamlessLoopRef.current;
    const trigger = triggerRef.current;
    const scrub = scrubRef.current;
    if (!seamlessLoop || !trigger || !scrub) return;

    const snappedTime = snapToCardCenter(offset);
    const progress =
      (snappedTime - seamlessLoop.duration() * iterationRef.current) /
      seamlessLoop.duration();
    const progressToScroll = (p: number) =>
      gsap.utils.clamp(
        1,
        trigger.end - 1,
        gsap.utils.wrap(0, 1, p) * trigger.end
      );
    const scroll = progressToScroll(progress);

    if (progress >= 1 || progress < 0) {
      iterationRef.current += Math.floor(progress);
      trigger.scroll(progress >= 1 ? 2 : trigger.end - 2);
      trigger.update();
      return;
    }
    trigger.scroll(scroll);
  }, []);

  const goPrev = useCallback(() => {
    const scrub = scrubRef.current;
    if (!scrub) return;
    scrollToOffset(playheadRef.current.offset - SPACING);
  }, [scrollToOffset]);

  const goNext = useCallback(() => {
    const scrub = scrubRef.current;
    if (!scrub) return;
    scrollToOffset(playheadRef.current.offset + SPACING);
  }, [scrollToOffset]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    isDraggingRef.current = true;
    startXRef.current = e.clientX;
    startOffsetRef.current = playheadRef.current.offset;
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const scrub = scrubRef.current;
    if (!scrub) return;
    scrub.vars.offset =
      startOffsetRef.current + (startXRef.current - e.clientX) * 0.001;
    scrub.invalidate().restart();
  }, []);

  const handlePointerUp = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    scrollToOffset(playheadRef.current.offset);
  }, [scrollToOffset]);

  useEffect(() => {
    const gallery = galleryRef.current;
    const cardsEl = cardsRef.current;
    if (!gallery || !cardsEl) return;

    const cards = Array.from(cardsEl.querySelectorAll<HTMLElement>("li"));
    if (cards.length !== CARD_IMAGES.length) return;

    gsap.set(cards, { xPercent: 400, opacity: 0, scale: 0 });

    const animateFunc = (element: HTMLElement) => {
      const tl = gsap.timeline();
      tl.fromTo(
        element,
        { scale: 0, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          zIndex: 100,
          duration: 0.5,
          yoyo: true,
          repeat: 1,
          ease: "power1.in",
          immediateRender: false,
        }
      ).fromTo(
        element,
        { xPercent: 400 },
        { xPercent: -400, duration: 1, ease: "none", immediateRender: false },
        0
      );
      return tl;
    };

    const seamlessLoop = buildSeamlessLoop(cards, SPACING, animateFunc);
    seamlessLoopRef.current = seamlessLoop;

    const playhead = playheadRef.current;
    const wrapTime = gsap.utils.wrap(0, seamlessLoop.duration());

    const scrub = gsap.to(playhead, {
      offset: 0,
      duration: 0.5,
      ease: "power3",
      paused: true,
      onUpdate: () => {
        seamlessLoop.time(wrapTime(playhead.offset));
      },
    });
    scrubRef.current = scrub;

    const trigger = ScrollTrigger.create({
      start: 0,
      end: `+=${SCROLL_END}`,
      pin: gallery,
      onUpdate(self) {
        const scroll = self.scroll();
        if (scroll > self.end - 1) {
          iterationRef.current += 1;
          self.scroll(2);
          self.update();
        } else if (scroll < 1 && self.direction < 0) {
          iterationRef.current -= 1;
          self.scroll(self.end - 2);
          self.update();
        } else {
          scrub.vars.offset =
            (iterationRef.current + self.progress) * seamlessLoop.duration();
          scrub.invalidate().restart();
        }
      },
    });
    triggerRef.current = trigger;

    const onScrollEnd = () => scrollToOffset(scrub.vars.offset);
    ScrollTrigger.addEventListener("scrollEnd", onScrollEnd);

    return () => {
      ScrollTrigger.removeEventListener("scrollEnd", onScrollEnd);
      trigger.kill();
      seamlessLoop.kill();
      scrub.kill();
      triggerRef.current = null;
      seamlessLoopRef.current = null;
      scrubRef.current = null;
    };
  }, [scrollToOffset]);

  const isDark = theme === "dark";
  const bgClass = isDark ? "bg-[#111]" : "bg-[#e8e8e8]";
  const actionClass = isDark
    ? "text-[#aaa] hover:text-[#fff]"
    : "text-[#555] hover:text-[#111]";
  /** ライトモード時のみカードの色を反転し、ダークと見た目を変える */
  const cardInvertClass = isDark ? "" : "invert";

  return (
    <div className={`relative ${bgClass}`} style={{ minHeight: "100vh" }}>
      <div style={{ height: SCROLL_END }} aria-hidden />

      <div
        ref={galleryRef}
        className={`gallery absolute left-0 top-0 h-screen w-full overflow-hidden ${bgClass}`}
      >
        <ul
          ref={cardsRef}
          className={`cards absolute left-1/2 top-[40%] h-72 w-56 -translate-x-1/2 -translate-y-1/2 list-none p-0 m-0 touch-none select-none grayscale ${cardInvertClass}`}
          style={{ touchAction: "pan-y" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {CARD_IMAGES.map((url, i) => (
            <li
              key={`${url}-${i}`}
              className={`absolute left-0 top-0 w-56 rounded-[0.8rem] bg-contain bg-no-repeat bg-center grayscale ${cardInvertClass}`}
              style={{
                aspectRatio: "9/16",
                backgroundImage: `url(${url})`,
              }}
            />
          ))}
        </ul>

        <div className="actions absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center justify-center gap-4">
          <button
            type="button"
            onClick={goPrev}
            className={`prev cursor-pointer border-none bg-transparent p-0 no-underline transition-colors ${actionClass}`}
          >
            Prev
          </button>
          <button
            type="button"
            onClick={goNext}
            className={`next cursor-pointer border-none bg-transparent p-0 no-underline transition-colors ${actionClass}`}
          >
            Next
          </button>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border border-current opacity-70 transition-opacity hover:opacity-100"
          style={{ color: isDark ? "#aaa" : "#555" }}
          title={isDark ? "ライトモードに切り替え" : "ダークモードに切り替え"}
          aria-label={isDark ? "ライトモードに切り替え" : "ダークモードに切り替え"}
        >
          {isDark ? "☀" : "☽"}
        </button>
      </div>

      <div className="drag-proxy invisible absolute" aria-hidden />
    </div>
  );
}
