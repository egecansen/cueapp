import { create } from 'zustand';

import type { ID, PlaceKind, Schedule } from '../types';

/**
 * What is on screen: which tab, and which bottom sheets are stacked over it.
 * The app has no pushed screens and no top bars; everything beyond the four
 * tabs opens as a sheet from the bottom edge, where a thumb already is.
 */

export type TabId = 'tasks' | 'places' | 'nudges' | 'settings';

export type SheetSpec =
  /** Quick add. Stays open so several things can be added in a row. */
  | { kind: 'compose'; placeId?: ID; placeKind?: PlaceKind }
  | { kind: 'task'; taskId: ID }
  | { kind: 'schedule'; mode: 'task' | 'nudge'; value: Schedule | null; onPick: (value: Schedule | null) => void }
  | { kind: 'nudge'; nudgeId?: ID }
  /** A place and what is waiting there. */
  | { kind: 'place'; placeId: ID }
  /** A kind of place ("any pharmacy"), what is waiting for it, and the nearest spots being watched. */
  | { kind: 'placeKind'; placeKind: PlaceKind }
  | { kind: 'placeEdit'; placeId?: ID; onSaved?: (placeId: ID) => void }
  | { kind: 'confirm'; title: string; body: string; action: string; danger?: boolean; onConfirm: () => void };

export interface SheetEntry {
  key: number;
  spec: SheetSpec;
  /** Set when the sheet has been asked to leave; it is removed once its exit animation ends. */
  closing: boolean;
}

interface UIState {
  tab: TabId;
  sheets: SheetEntry[];
  /** Until this moment (ms since epoch) the screen ignores presses: a sheet is still moving. */
  settleUntil: number;
}

export const useUI = create<UIState>(() => ({ tab: 'tasks', sheets: [], settleUntil: 0 }));

let nextKey = 1;

/**
 * How long the screen ignores presses after a sheet opens or closes: the length
 * of the transition plus a beat. See the shield in SheetHost.
 */
export const SETTLE_MS = 400;

/** The sheets still on their way in or resting; ones already leaving do not count. */
const live = (sheets: SheetEntry[]) => sheets.filter((sheet) => !sheet.closing);

export function setTab(tab: TabId): void {
  useUI.setState({ tab });
}

export function openSheet(spec: SheetSpec): void {
  useUI.setState((state) => {
    // One sheet of each kind at a time. A request for a kind that is already open can only be a
    // stray second press of whatever opened it, and stacking a twin would leave one to "come back"
    // when the other is closed.
    if (live(state.sheets).some((sheet) => sheet.spec.kind === spec.kind)) return state;
    return { sheets: [...state.sheets, { key: nextKey++, spec, closing: false }], settleUntil: Date.now() + SETTLE_MS };
  });
}

/** Ask a sheet to leave (the top one unless a key is given). Returns false when there was nothing to close. */
export function closeSheet(key?: number): boolean {
  const open = live(useUI.getState().sheets);
  const target = key ?? open[open.length - 1]?.key;
  if (target === undefined || !open.some((sheet) => sheet.key === target)) return false;
  useUI.setState((state) => ({
    sheets: state.sheets.map((sheet) => (sheet.key === target ? { ...sheet, closing: true } : sheet)),
    settleUntil: Date.now() + SETTLE_MS,
  }));
  return true;
}

export function closeAllSheets(): void {
  useUI.setState((state) => ({ sheets: state.sheets.map((sheet) => ({ ...sheet, closing: true })), settleUntil: Date.now() + SETTLE_MS }));
}

/** Called by a sheet when its exit animation has finished. */
export function removeSheet(key: number): void {
  useUI.setState((state) => ({ sheets: state.sheets.filter((sheet) => sheet.key !== key) }));
}

export function hasOpenSheet(): boolean {
  return live(useUI.getState().sheets).length > 0;
}
