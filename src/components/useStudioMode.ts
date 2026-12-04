import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { DrillRequest } from '../core/drill';
import type { Recall } from '../core/song-recall';
import type { Tab } from './ModeTabs';

/**
 * What the studio is doing: a tab, and on Practice or Songs perhaps a drill or a recall that takes over the deck.
 * A drill outside Practice, or a recall outside Songs, cannot be written. A drill with no request deals random notes.
 */
export type StudioMode =
  | { tab: 'explore' }
  | { tab: 'practice'; drill?: { request?: DrillRequest } }
  | { tab: 'songs'; recall?: Recall }
  | { tab: 'phrases' };

/** A drill or a recall replaces the deck with its prompt, above the board, and sets the board itself. */
export type Takeover = 'drill' | 'recall';

export function takeoverOf(mode: StudioMode): Takeover | undefined {
  if (mode.tab === 'practice' && mode.drill) return 'drill';
  if (mode.tab === 'songs' && mode.recall) return 'recall';
  return undefined;
}

/**
 * Choosing a tab leaves any drill or recall. Choosing Songs again keeps a recall running (only its sound stops), while
 * choosing Practice again ends a drill: kept as it was when the mode became one value (Miguel, 2026-12-03).
 */
export function chosen(mode: StudioMode, tab: Tab): StudioMode {
  return mode.tab === 'songs' && tab === 'songs' ? mode : { tab };
}

/** A change inside a running recall. Once the recall has ended it does nothing, so a slip's timer cannot bring one back. */
export function recalled(mode: StudioMode, change: (recall: Recall) => Recall | null): StudioMode {
  if (mode.tab !== 'songs' || !mode.recall) return mode;
  const recall = change(mode.recall);
  return recall ? { tab: 'songs', recall } : { tab: 'songs' };
}

/** How the Songs tab runs a recall: the round itself lives in the mode, the rules for it in `useSongs`. */
export interface RecallControl {
  recall: Recall | null;
  /** Starts a round, or the next one; `from` is the id of the control that hands focus back when it ends. */
  start: (recall: Recall, from: string) => void;
  /** Ends the round from its own End button. */
  end: () => void;
  change: (change: (recall: Recall) => Recall | null) => void;
}

/**
 * Owns the studio's mode and every move between modes. Each move stops what is sounding. Starting a drill or a recall
 * focuses the deck; ending one with its own End button gives focus back to the control that started it (by id, since that
 * control unmounted meanwhile), or to `fallbackFocus` if it is gone. Leaving by a tab moves no focus.
 */
export function useStudioMode({ stopSounds, fallbackFocus }: { stopSounds: () => void; fallbackFocus: RefObject<HTMLElement | null> }) {
  const [mode, setMode] = useState<StudioMode>({ tab: 'explore' });
  const deck = useRef<HTMLDivElement>(null);
  const trigger = useRef('');
  const giveBack = useRef(false);
  const takeover = takeoverOf(mode);

  useEffect(() => {
    if (takeover) { deck.current?.focus(); return; }
    if (!giveBack.current) return;
    giveBack.current = false;
    (document.getElementById(trigger.current) ?? fallbackFocus.current)?.focus();
  }, [takeover]);

  function begin(next: StudioMode, from: string) {
    stopSounds();
    trigger.current = from;
    giveBack.current = false;
    setMode(next);
  }
  function end(next: StudioMode) {
    stopSounds();
    giveBack.current = true;
    setMode(next);
  }

  const recall: RecallControl = {
    recall: mode.tab === 'songs' ? mode.recall ?? null : null,
    start: (round, from) => begin({ tab: 'songs', recall: round }, from),
    end: () => end({ tab: 'songs' }),
    change: change => setMode(current => recalled(current, change)),
  };

  return {
    mode, takeover, deck, recall,
    chooseTab(tab: Tab) {
      stopSounds();
      giveBack.current = false;
      setMode(current => chosen(current, tab));
    },
    startDrill: (request: DrillRequest | undefined, from: string) => begin({ tab: 'practice', drill: { request } }, from),
    endDrill: () => end({ tab: 'practice' }),
  };
}
