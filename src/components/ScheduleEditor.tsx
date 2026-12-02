import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useFmt, useT } from '../i18n';
import {
  convertSchedule,
  formatDayTime,
  formatMinutes,
  HOURLY_STEPS,
  MAX_MONTH_DAY,
  nextOccurrence,
  normalizeWeekdays,
  WEEK_ORDER,
} from '../lib/schedule';
import { useStore } from '../store/store';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import { space, type Theme } from '../theme/tokens';
import type { Schedule, ScheduleKind } from '../types';
import { Segmented, Stepper } from './controls';
import { DateTimeField } from './DateTimeField';
import { Icon } from './Icon';
import { Divider } from './layout';
import { Tap } from './Tap';
import { Txt } from './Txt';

interface ScheduleEditorProps {
  value: Schedule;
  onChange: (value: Schedule) => void;
  now: number;
}

const timeOf = (hour: number, minute: number) => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d;
};

/** Picks when something should fire. Shared by task reminders and nudges. */
export function ScheduleEditor({ value, onChange, now }: ScheduleEditorProps) {
  const { color } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const styles = useStyles(makeStyles);
  const activeStart = useStore((s) => s.settings.activeStart);
  const activeEnd = useStore((s) => s.settings.activeEnd);
  const hours = { activeStart, activeEnd };

  const kinds: { value: ScheduleKind; label: string }[] = [
    { value: 'once', label: t.schedule.once },
    { value: 'hourly', label: t.schedule.hourly },
    { value: 'daily', label: t.schedule.daily },
    { value: 'weekly', label: t.schedule.weekly },
    { value: 'monthly', label: t.schedule.monthly },
  ];
  // Bare numbers: seven choices have to share one row, and the label above them names the unit.
  const steps = HOURLY_STEPS.map((step) => ({ value: String(step), label: String(step) }));
  const next = nextOccurrence(value, hours, now);

  return (
    <View style={{ gap: space.md }}>
      <Segmented<ScheduleKind> value={value.kind} options={kinds} onChange={(kind) => onChange(convertSchedule(value, kind, now))} />

      <View style={styles.detail}>
        {value.kind === 'once' ? (
          <>
            <Line label={t.schedule.date}>
              <DateTimeField
                mode="date"
                label={t.schedule.date}
                value={new Date(value.at)}
                minimumDate={new Date(now)}
                onChange={(d) => {
                  const at = new Date(value.at);
                  at.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
                  onChange({ kind: 'once', at: at.getTime() });
                }}
              />
            </Line>
            <Divider inset={0} />
            <Line label={t.schedule.time}>
              <DateTimeField
                mode="time"
                label={t.schedule.time}
                value={new Date(value.at)}
                onChange={(d) => {
                  const at = new Date(value.at);
                  at.setHours(d.getHours(), d.getMinutes(), 0, 0);
                  onChange({ kind: 'once', at: at.getTime() });
                }}
              />
            </Line>
          </>
        ) : null}

        {value.kind === 'hourly' ? (
          <View style={styles.block}>
            <Txt variant="body">{t.schedule.every}</Txt>
            <Segmented<string> value={String(value.every)} options={steps} onChange={(step) => onChange({ kind: 'hourly', every: Number(step) })} />
            <Txt variant="secondary" color="textSoft">
              {t.schedule.hourlyNote(formatMinutes(activeStart, fmt), formatMinutes(activeEnd, fmt))}
            </Txt>
          </View>
        ) : null}

        {value.kind === 'weekly' ? (
          <>
            <View style={styles.block}>
              <Txt variant="body">{t.schedule.days}</Txt>
              <View style={styles.week}>
                {WEEK_ORDER.map((day) => {
                  const selected = value.weekdays.includes(day);
                  return (
                    <Tap
                      key={day}
                      haptic
                      hitSlop={3}
                      accessibilityRole="checkbox"
                      accessibilityLabel={t.time.weekdayLong[day - 1]}
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        const days = selected ? value.weekdays.filter((d) => d !== day) : [...value.weekdays, day];
                        // A weekly schedule with no days would never fire, so the last one stays.
                        if (days.length > 0) onChange({ ...value, weekdays: normalizeWeekdays(days) });
                      }}
                      style={[styles.day, { backgroundColor: selected ? color.accent : color.card }]}
                    >
                      <Txt variant="label" style={{ color: selected ? color.onAccent : color.textSoft, fontWeight: '600' }}>
                        {t.time.weekdayTiny[day - 1]}
                      </Txt>
                    </Tap>
                  );
                })}
              </View>
            </View>
            <Divider inset={0} />
          </>
        ) : null}

        {value.kind === 'monthly' ? (
          <>
            <Line label={t.schedule.dayOfMonth}>
              <Stepper
                value={value.day}
                min={1}
                max={MAX_MONTH_DAY}
                lessLabel={t.schedule.earlier}
                moreLabel={t.schedule.later}
                onChange={(day) => onChange({ ...value, day })}
              />
            </Line>
            <Divider inset={0} />
          </>
        ) : null}

        {value.kind === 'daily' || value.kind === 'weekly' || value.kind === 'monthly' ? (
          <Line label={t.schedule.time}>
            <DateTimeField
              mode="time"
              label={t.schedule.time}
              value={timeOf(value.hour, value.minute)}
              onChange={(d) => onChange({ ...value, hour: d.getHours(), minute: d.getMinutes() })}
            />
          </Line>
        ) : null}
      </View>

      <View style={styles.next}>
        <Icon name={next === null ? 'warning' : 'bell'} size={16} color={next === null ? color.danger : color.textSoft} strokeWidth={2.1} />
        <Txt variant="secondary" style={{ color: next === null ? color.danger : color.textSoft, flex: 1 }}>
          {next === null ? t.schedule.past : t.schedule.next(formatDayTime(next, now, fmt))}
        </Txt>
      </View>
    </View>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.line}>
      <Txt variant="body" style={{ flexShrink: 1 }}>
        {label}
      </Txt>
      {children}
    </View>
  );
}

const makeStyles = (theme: Theme) => ({
  detail: {
    backgroundColor: theme.color.field,
    borderRadius: 18,
    paddingHorizontal: space.lg,
  },
  line: {
    minHeight: 60,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: space.md,
  },
  block: { paddingVertical: space.lg, gap: space.md },
  week: { flexDirection: 'row' as const, justifyContent: 'space-between' as const },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center' as const, justifyContent: 'center' as const },
  next: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, paddingHorizontal: 4 },
});
