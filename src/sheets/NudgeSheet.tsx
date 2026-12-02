import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Field } from '../components/controls';
import { Icon } from '../components/Icon';
import { PresetChips } from '../components/PresetChips';
import { Txt } from '../components/Txt';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { removeNudge } from '../lib/actions';
import { thud } from '../lib/haptics';
import { dismissKeyboard } from '../lib/keyboard';
import { requestNotifications, usePermissions } from '../lib/permissions';
import { describeSchedule, nudgePresets } from '../lib/schedule';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import type { ID, Schedule } from '../types';
import { Sheet, SheetActions } from './Sheet';
import { closeSheet, openSheet, type SheetEntry } from './store';

/** A nudge: when Cue should ask whether there is anything to add, and what it should say. */
export function NudgeSheet({ entry, nudgeId }: { entry: SheetEntry; nudgeId?: ID }) {
  const { color } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const now = useNow();
  const existing = useStore((s) => (nudgeId ? s.nudges.find((nudge) => nudge.id === nudgeId) : undefined));
  const addNudge = useStore((s) => s.addNudge);
  const updateNudge = useStore((s) => s.updateNudge);
  const notifications = usePermissions((s) => s.notifications);

  const [label, setLabel] = useState(existing?.label ?? '');
  const [schedule, setSchedule] = useState<Schedule>(() => existing?.schedule ?? nudgePresets()[0].schedule);

  const gone = nudgeId !== undefined && !existing;
  useEffect(() => {
    if (gone) closeSheet(entry.key);
  }, [gone, entry.key]);

  const close = () => closeSheet(entry.key);

  const save = () => {
    thud();
    if (nudgeId) updateNudge(nudgeId, { label: label.trim(), schedule });
    else addNudge({ label, schedule });
    if (notifications === 'undetermined') void requestNotifications();
    close();
  };

  return (
    <Sheet
      entry={entry}
      title={nudgeId ? t.nudges.editTitle : t.nudges.newTitle}
      footer={
        <SheetActions>
          {nudgeId ? (
            <Button
              kind="dangerQuiet"
              label={t.common.delete}
              onPress={() => {
                close();
                removeNudge(nudgeId);
              }}
              style={{ flex: 1 }}
            />
          ) : null}
          <Button kind="quiet" label={t.common.cancel} onPress={close} style={{ flex: 1 }} />
          <Button label={nudgeId ? t.common.save : t.nudges.add} onPress={save} style={{ flex: nudgeId ? 1.3 : 1.6 }} />
        </SheetActions>
      }
    >
      <View style={{ gap: space.lg }}>
        <Field
          value={label}
          onChangeText={setLabel}
          placeholder={t.nudges.labelPlaceholder}
          accessibilityLabel={t.nudges.labelPlaceholder}
          maxLength={60}
          returnKeyType="done"
        />

        <View style={{ gap: space.sm }}>
          <Txt variant="heading" color="textSoft" style={{ paddingHorizontal: 4 }}>
            {t.nudges.when}
          </Txt>
          <PresetChips
            mode="nudge"
            value={schedule}
            now={now}
            onPick={setSchedule}
            onCustom={() => {
              dismissKeyboard();
              openSheet({ kind: 'schedule', mode: 'nudge', value: schedule, onPick: (next) => next && setSchedule(next) });
            }}
          />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: 4 }}>
          <Icon name="bell" size={17} color={color.accentText} strokeWidth={2.1} />
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {describeSchedule(schedule, fmt, now)}
          </Txt>
        </View>
      </View>
    </Sheet>
  );
}
