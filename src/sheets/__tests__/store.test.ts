import { closeSheet, openSheet, removeSheet, SETTLE_MS, useUI } from '../store';

const live = () => useUI.getState().sheets.filter((sheet) => !sheet.closing);

beforeEach(() => {
  useUI.setState({ tab: 'tasks', sheets: [], settleUntil: 0 });
});

describe('sheet stack', () => {
  it('opens a sheet and shields the screen while it moves', () => {
    const before = Date.now();
    openSheet({ kind: 'compose' });
    expect(live()).toHaveLength(1);
    expect(useUI.getState().settleUntil).toBeGreaterThanOrEqual(before + SETTLE_MS);
  });

  it('ignores a second request for a kind already open, such as a doubled tap on "New place"', () => {
    openSheet({ kind: 'compose' });
    openSheet({ kind: 'placeEdit' });
    openSheet({ kind: 'placeEdit' });
    expect(live().map((sheet) => sheet.spec.kind)).toEqual(['compose', 'placeEdit']);
  });

  it('closes the top sheet only, and shields the screen while it leaves', () => {
    openSheet({ kind: 'compose' });
    openSheet({ kind: 'placeEdit' });
    useUI.setState({ settleUntil: 0 });
    expect(closeSheet()).toBe(true);
    expect(live().map((sheet) => sheet.spec.kind)).toEqual(['compose']);
    expect(useUI.getState().settleUntil).toBeGreaterThan(Date.now());
  });

  it('allows the same kind again once the old one is on its way out', () => {
    openSheet({ kind: 'placeEdit' });
    const [first] = live();
    closeSheet(first.key);
    openSheet({ kind: 'placeEdit' });
    expect(live()).toHaveLength(1);
    expect(live()[0].key).not.toBe(first.key);
    removeSheet(first.key);
    expect(useUI.getState().sheets).toHaveLength(1);
  });

  it('reports when there was nothing to close', () => {
    expect(closeSheet()).toBe(false);
    openSheet({ kind: 'nudge' });
    const [sheet] = live();
    expect(closeSheet(sheet.key)).toBe(true);
    expect(closeSheet(sheet.key)).toBe(false);
  });
});
