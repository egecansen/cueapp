import { useEffect, useReducer, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';

import { ComposeSheet } from './ComposeSheet';
import { ConfirmSheet } from './ConfirmSheet';
import { NudgeSheet } from './NudgeSheet';
import { PlaceEditSheet } from './PlaceEditSheet';
import { KindSheet } from './KindSheet';
import { PlaceSheet } from './PlaceSheet';
import { ScheduleSheet } from './ScheduleSheet';
import { SheetArea } from './Sheet';
import { closeSheet, setTab, useUI, type SheetEntry } from './store';
import { TaskSheet } from './TaskSheet';

/** Draws the stack of open sheets over the tabs, and handles "back". */
/** In a browser, pressing the shield must not take focus (and with it the keyboard) away from a text field. */
const KEEP_FOCUS = Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : null;

export function SheetHost() {
  const sheets = useUI((s) => s.sheets);
  const [area, setArea] = useState({ width: 0, height: 0 });

  // While a sheet is on its way in or out, and for a beat afterwards, the whole screen ignores
  // presses. Without this, a second tap on Cancel (or the duplicate click some phone browsers
  // send after a tap) passes through the leaving sheet and presses whatever lies under it:
  // "New place" or the add button, which open the map again, a task's Delete, a tab. The same
  // goes for a second tap on whatever opened a sheet. The shield is drawn in the same update
  // that starts the move, so there is no moment when the leaving sheet is see-through and
  // nothing is guarding what is under it.
  const settleUntil = useUI((s) => s.settleUntil);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const left = settleUntil - Date.now();
    if (left <= 0) return;
    const timer = setTimeout(rerender, left + 10);
    return () => clearTimeout(timer);
  }, [settleUntil]);
  const settling = Date.now() < settleUntil;

  useEffect(() => {
    // Android's back gesture: close the top sheet, then return to the first tab, then leave the app.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (closeSheet()) return true;
      if (useUI.getState().tab !== 'tasks') {
        setTab('tasks');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) closeSheet();
    };
    // Capture phase: a focused text field stops its key events from bubbling, which would
    // otherwise make Escape do nothing while typing.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <View
      // As a prop, not a style: the web build only understands "box-none" this way.
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setArea((current) => (current.width === width && current.height === height ? current : { width, height }));
      }}
    >
      <SheetArea.Provider value={area}>
        {sheets.map((entry) => (
          <SheetBody key={entry.key} entry={entry} />
        ))}
      </SheetArea.Provider>
      {settling ? (
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          {...KEEP_FOCUS}
        />
      ) : null}
    </View>
  );
}

function SheetBody({ entry }: { entry: SheetEntry }) {
  const { spec } = entry;
  switch (spec.kind) {
    case 'compose':
      return <ComposeSheet entry={entry} placeId={spec.placeId} placeKind={spec.placeKind} />;
    case 'task':
      return <TaskSheet entry={entry} taskId={spec.taskId} />;
    case 'schedule':
      return <ScheduleSheet entry={entry} spec={spec} />;
    case 'nudge':
      return <NudgeSheet entry={entry} nudgeId={spec.nudgeId} />;
    case 'place':
      return <PlaceSheet entry={entry} placeId={spec.placeId} />;
    case 'placeKind':
      return <KindSheet entry={entry} placeKind={spec.placeKind} />;
    case 'placeEdit':
      return <PlaceEditSheet entry={entry} placeId={spec.placeId} onSaved={spec.onSaved} />;
    case 'confirm':
      return <ConfirmSheet entry={entry} spec={spec} />;
  }
}
