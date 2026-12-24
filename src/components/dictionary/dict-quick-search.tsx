"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import type { Lang } from "@/lib/i18n";
import { useJaVoice } from "@/components/zero/use-voice";
import { search, type DictIndex, type PosGroup } from "@/lib/dict/search";
import type { DictLabels } from "@/lib/dict/labels";
import {
  EXAMPLES,
  KanjiCard,
  WebLinks,
  WordCard,
  fill,
  loadIndex,
} from "./dictionary-search";

const LIMIT = 20;

/**
 * Slim dictionary search bar for the dashboard (under the JLPT countdown).
 * Tapping it slides up a sheet with the keyboard already open; results show
 * as you type, from the same data as the Dictionary page. The data (~1 MB)
 * is only downloaded once the bar is touched.
 */
export function DictQuickSearch({
  labels,
  lang,
}: {
  labels: DictLabels;
  lang: Lang;
}) {
  const L = labels;
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState<DictIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [drag, setDrag] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLButtonElement>(null);
  const startY = useRef<number | null>(null);
  const { ready: voiceReady, speak } = useJaVoice();

  const load = useCallback(() => {
    setFailed(false);
    loadIndex()
      .then(setIndex)
      .catch(() => setFailed(true));
  }, []);

  const show = () => {
    load();
    // Render the sheet now, inside the tap, so the phone opens the keyboard.
    flushSync(() => setOpen(true));
    inputRef.current?.focus({ preventScroll: true });
  };
  const close = useCallback(() => {
    inputRef.current?.blur();
    setOpen(false);
    setDrag(0);
    barRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setQuery(input.trim()), 180);
    return () => window.clearTimeout(t);
  }, [input]);

  // While open: no page scrolling behind the sheet, Esc closes it.
  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const result = useMemo(
    () => (index && query ? search(index, query, LIMIT) : null),
    [index, query],
  );
  const lookUp = (q: string) => {
    setInput(q);
    setQuery(q);
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const posLabel = (g: PosGroup) => L[`dict.pos.${g}`];
  const nf = new Intl.NumberFormat(
    lang === "ne" ? "ne-NP" : lang === "ja" ? "ja-JP" : "en-GB",
  );

  // Swipe the top of the sheet down to close it.
  const onTouchStart = (e: React.TouchEvent) =>
    (startY.current = e.touches[0].clientY);
  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current !== null)
      setDrag(Math.max(0, e.touches[0].clientY - startY.current));
  };
  const onTouchEnd = () => {
    startY.current = null;
    if (drag > 90) close();
    else setDrag(0);
  };

  return (
    <>
      <button
        ref={barRef}
        type="button"
        onClick={show}
        onPointerDown={() => loadIndex().catch(() => {})}
        className="flex h-[38px] w-full items-center gap-2 rounded-full border-[1.5px] border-[#E9E2D6] bg-white pl-3.5 pr-1.5 text-left shadow-sm transition hover:border-[#FFC078] active:scale-[0.99]"
        aria-haspopup="dialog"
        data-testid="dict-quick"
      >
        <span aria-hidden className="text-[15px]">
          🔍
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-ink/45">
          {L["dict.quickBar"]}
        </span>
        <span
          className="shrink-0 rounded-full bg-[#FFF0E6] px-2.5 py-1 text-[11px] font-bold text-[#D9480F]"
          lang="ja"
          aria-hidden
        >
          辞書
        </span>
      </button>

      {/* In a portal: the sticky strip around the bar blurs its background,
          which would trap a fixed popup inside the strip. */}
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60]"
            role="dialog"
            aria-modal="true"
            aria-label={L["dict.quickTitle"]}
            data-testid="dict-sheet"
          >
            <button
              type="button"
              aria-label={L["dict.close"]}
              tabIndex={-1}
              onClick={close}
              className="absolute inset-0 animate-[gz-fade-in_.2s_ease-out] bg-ink/45"
            />
            <div
              className="absolute inset-x-0 bottom-0 mx-auto flex h-[85dvh] max-w-2xl animate-[gz-sheet-up_.25s_ease-out] flex-col rounded-t-[1.6rem] bg-[#FFFDF9] shadow-2xl sm:bottom-6 sm:h-[80dvh] sm:rounded-[1.6rem]"
              style={{
                transform: drag ? `translateY(${drag}px)` : undefined,
                transition: drag ? "none" : "transform .2s",
              }}
            >
              <div
                className="shrink-0 px-4 pt-2.5"
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
              >
                <div
                  className="mx-auto mb-2 h-1.5 w-11 rounded-full bg-[#E3D9CA]"
                  aria-hidden
                />
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="font-heading text-lg text-ink">
                    <span aria-hidden>📖 </span>
                    {L["dict.quickTitle"]}
                  </h2>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={L["dict.close"]}
                    className="grid h-8 w-8 place-items-center rounded-full bg-[#F1EBE1] text-ink/60 hover:text-ink"
                    data-testid="dict-sheet-close"
                  >
                    ✕
                  </button>
                </div>
                <form
                  role="search"
                  className="relative"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setQuery(input.trim());
                    inputRef.current?.blur();
                  }}
                >
                  <span
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden
                  >
                    🔍
                  </span>
                  <input
                    ref={inputRef}
                    type="search"
                    inputMode="search"
                    enterKeyHint="search"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={60}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={L["dict.placeholder"]}
                    aria-label={L["dict.searchLabel"]}
                    data-testid="dict-sheet-input"
                    className="h-11 w-full rounded-2xl border-2 border-[#FF922B] bg-white pl-10 pr-11 text-base text-ink outline-none placeholder:text-ink/35 [&::-webkit-search-cancel-button]:hidden"
                  />
                  {input && (
                    <button
                      type="button"
                      onClick={() => {
                        setInput("");
                        setQuery("");
                        inputRef.current?.focus();
                      }}
                      aria-label={L["dict.clear"]}
                      className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-xl text-ink/40 hover:bg-ink/5 hover:text-ink"
                      data-testid="dict-sheet-clear"
                    >
                      ✕
                    </button>
                  )}
                </form>
              </div>

              <div
                ref={listRef}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-3"
                aria-live="polite"
              >
                {failed ? (
                  <div className="py-8 text-center" data-testid="dict-error">
                    <p className="text-sm text-ink/70">{L["dict.loadError"]}</p>
                    <button
                      type="button"
                      onClick={load}
                      className="mt-3 rounded-full bg-menu px-5 py-2 text-sm font-bold text-white shadow"
                    >
                      {L["dict.retry"]}
                    </button>
                  </div>
                ) : !index ? (
                  <div
                    className="flex items-center justify-center gap-3 py-8 text-sm text-ink/60"
                    data-testid="dict-loading"
                  >
                    <span
                      className="h-5 w-5 animate-spin rounded-full border-2 border-[#F76707] border-t-transparent"
                      aria-hidden
                    />
                    {L["dict.loading"]}
                  </div>
                ) : !result ? (
                  <div className="py-2" data-testid="dict-empty">
                    <p className="text-sm text-ink/60">{L["dict.emptyTip"]}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-ink/50">
                        {L["dict.try"]}
                      </span>
                      {EXAMPLES.map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => lookUp(ex)}
                          className="rounded-full bg-[#FFF4E6] px-3 py-1 font-bold text-[#D9480F] ring-1 ring-[#F76707]/15"
                          data-testid="dict-example"
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                    <p className="mt-4 text-xs font-bold text-ink/35">
                      {fill(L["dict.size"], {
                        words: nf.format(index.words.length),
                        kanji: nf.format(index.kanjiList.length),
                      })}
                    </p>
                  </div>
                ) : result.total === 0 && result.kanji.length === 0 ? (
                  <div
                    className="flex flex-col items-center py-6 text-center"
                    data-testid="dict-none"
                  >
                    <p className="font-bold text-ink">
                      {fill(L["dict.none"], { q: query })}
                    </p>
                    <p className="mt-1 text-sm text-ink/60">
                      {L["dict.noneTip"]}
                    </p>
                    <WebLinks q={query} lang={lang} L={L} big />
                  </div>
                ) : (
                  <>
                    {lang !== "en" && (
                      <p className="mb-2 text-xs font-bold text-ink/50">
                        ℹ️ {L["dict.englishNote"]}
                      </p>
                    )}
                    {result.kanji.length > 0 && (
                      <div
                        className="mb-3 grid gap-2.5"
                        data-testid="dict-kanji-section"
                      >
                        {result.kanji.slice(0, 3).map((k) => (
                          <KanjiCard
                            key={k.char}
                            k={k}
                            L={L}
                            onLookUp={lookUp}
                          />
                        ))}
                      </div>
                    )}
                    {result.total > 0 && (
                      <>
                        <p
                          className="mb-2 text-xs font-bold text-ink/40"
                          data-testid="dict-count"
                        >
                          {fill(L["dict.results"], {
                            n: nf.format(result.total),
                          })}
                        </p>
                        <ul className="space-y-2.5">
                          {result.words.map((w) => (
                            <WordCard
                              key={w.id}
                              w={w}
                              L={L}
                              posLabel={posLabel}
                              index={index}
                              onLookUp={lookUp}
                              voice={voiceReady ? speak : null}
                            />
                          ))}
                        </ul>
                      </>
                    )}
                    <WebLinks q={query} lang={lang} L={L} />
                  </>
                )}

                <div className="mt-5 text-center">
                  <Link
                    href={
                      query
                        ? `/dictionary?q=${encodeURIComponent(query)}`
                        : "/dictionary"
                    }
                    className="inline-block rounded-full bg-[#FFF0E6] px-5 py-2.5 text-sm font-bold text-[#D9480F] transition hover:bg-[#FFE8CC]"
                    data-testid="dict-open-full"
                  >
                    {L["dict.openFull"]} →
                  </Link>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
