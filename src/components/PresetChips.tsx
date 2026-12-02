import { View } from 'react-native';

import { useFmt, useT } from '../i18n';
import { formatClock, formatTime, nudgePresets, sameSchedule, taskPresets } from '../lib/schedule';
import { space } from '../theme/tokens';
import type { Schedule } from '../types';
import { Chip } from './controls';

interface PresetChipsProps {
  mode: 'task' | 'nudge';
  value: Schedule | null;
  now: number;
  onPick: (schedule: Schedule) => void;
  /** Adds a "Custom…" chip that opens the full editor. */
  onCustom?: () => void;
  /** Leave out the repeating presets, where the editor below already offers them. */
  onceOnly?: boolean;
  /** What the chips sit on (see Chip). */
  on?: 'card' | 'field';
}

/** One-tap reminder times. A chip is lit when it matches the current schedule. */
export function PresetChips({ mode, value, now, onPick, onCustom, onceOnly, on }: PresetChipsProps) {
  const t = useT();
  const fmt = useFmt();

  /** The time a preset stands for. "Every week" also says which day, since its name does not. */
  const detail = (id: string, schedule: Schedule): string | undefined => {
    switch (schedule.kind) {
      case 'once':
        return formatClock(schedule.at, fmt);
      case 'daily':
        return formatTime(schedule.hour, schedule.minute, fmt);
      case 'weekly':
        return id === 'everyWeek'
          ? `${t.time.weekdayShort[schedule.weekdays[0] - 1]} ${formatTime(schedule.hour, schedule.minute, fmt)}`
          : formatTime(schedule.hour, schedule.minute, fmt);
      default:
        return undefined;
    }
  };

  const presets = mode === 'task' ? taskPresets(now).filter((preset) => !onceOnly || preset.schedule.kind === 'once') : nudgePresets();
  const matched = presets.some((preset) => sameSchedule(value, preset.schedule));

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {presets.map((preset) => (
        <Chip
          key={preset.id}
          label={t.presets[preset.id]}
          detail={detail(preset.id, preset.schedule)}
          selected={sameSchedule(value, preset.schedule)}
          onPress={() => onPick(preset.schedule)}
          on={on}
        />
      ))}
      {onCustom ? <Chip label={t.common.custom} icon="pencil" selected={value !== null && !matched} onPress={onCustom} on={on} /> : null}
    </View>
  );
}
