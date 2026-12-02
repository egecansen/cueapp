import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '../components/controls';
import { PresetChips } from '../components/PresetChips';
import { ScheduleEditor } from '../components/ScheduleEditor';
import { useNow } from '../hooks/useNow';
import { useT } from '../i18n';
import { defaultSchedule, nextOccurrence } from '../lib/schedule';
import { useStore } from '../store/store';
import { space } from '../theme/tokens';
import type { Schedule } from '../types';
import { Sheet, SheetActions } from './Sheet';
import { closeSheet, type SheetEntry, type SheetSpec } from './store';

type Spec = Extract<SheetSpec, { kind: 'schedule' }>;

/**
 * The full reminder editor: once, hourly, daily, weekly or monthly. Nothing is
 * applied until the button at the bottom is pressed, so it can be explored freely.
 */
export function ScheduleSheet({ entry, spec }: { entry: SheetEntry; spec: Spec }) {
  const t = useT();
  const now = useNow(15_000);
  const activeStart = useStore((s) => s.settings.activeStart);
  const activeEnd = useStore((s) => s.settings.activeEnd);
  const [draft, setDraft] = useState<Schedule>(() => spec.value ?? defaultSchedule('once', Date.now()));

  const close = () => closeSheet(entry.key);
  const valid = nextOccurrence(draft, { activeStart, activeEnd }, now) !== null;

  return (
    <Sheet
      entry={entry}
      title={spec.mode === 'task' ? t.schedule.title : t.nudges.when}
      footer={
        <SheetActions>
          <Button kind="quiet" label={t.common.cancel} onPress={close} style={{ flex: 1 }} />
          {spec.mode === 'task' && spec.value ? (
            <Button
              kind="dangerQuiet"
              label={t.schedule.remove}
              accessibilityLabel={t.compose.clearReminder}
              onPress={() => {
                spec.onPick(null);
                close();
              }}
              style={{ flex: 1 }}
            />
          ) : null}
          <Button
            label={t.schedule.set}
            disabled={!valid}
            onPress={() => {
              spec.onPick(draft);
              close();
            }}
            style={{ flex: 1.3 }}
          />
        </SheetActions>
      }
    >
      <View style={{ gap: space.lg }}>
        {spec.mode === 'task' ? <PresetChips mode="task" onceOnly value={draft} now={now} onPick={setDraft} /> : null}
        <ScheduleEditor value={draft} onChange={setDraft} now={now} />
      </View>
    </Sheet>
  );
}
