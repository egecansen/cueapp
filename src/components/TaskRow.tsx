import { memo } from 'react';
import { View } from 'react-native';

import { useT } from '../i18n';
import type { TaskView } from '../lib/grouping';
import { dayDiff, describeSchedule, formatClock, formatDayTime, formatSoon, repeats, type Fmt } from '../lib/schedule';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import type { Place } from '../types';
import { Check } from './Check';
import { Icon, type IconName } from './Icon';
import { SwipeRow } from './SwipeRow';
import { Tap } from './Tap';
import { Txt } from './Txt';

interface TaskRowProps {
  view: TaskView;
  places: Place[];
  now: number;
  fmt: Fmt;
  onOpen: (taskId: string) => void;
  onToggle: (taskId: string) => void;
  /** Leaving this out turns the swipe-to-delete off (used inside a place's sheet). */
  onDelete?: (taskId: string) => void;
  /** Hide the places a task is tied to, where the surroundings already say it. */
  hidePlaces?: boolean;
  /** Background the row sits on, when that is not a card. */
  surface?: string;
}

/** One task: tick on the left, when it reminds on the right, everything else in a quiet line under the title. */
export const TaskRow = memo(function TaskRow({ view, places, now, fmt, onOpen, onToggle, onDelete, hidePlaces, surface }: TaskRowProps) {
  const { color } = useTheme();
  const t = useT();
  const { task, next, missed, snoozed } = view;

  const placeNames = hidePlaces
    ? ''
    : [
        ...task.placeIds.map((id) => places.find((place) => place.id === id)?.name).filter((name): name is string => !!name),
        ...(task.kinds ?? []).map((kind) => t.kinds[kind].any),
      ].join(', ');

  const meta: { icon: IconName; text: string }[] = [];
  if (!task.done) {
    if (snoozed && task.snoozedUntil) meta.push({ icon: 'snooze', text: t.tasks.snoozedUntil(formatDayTime(task.snoozedUntil, now, fmt)) });
    if (task.schedule && repeats(task.schedule)) meta.push({ icon: 'repeat', text: describeSchedule(task.schedule, fmt, now) });
    // A missed one-off says when it was due; one on a later day adds the time the pill has no room for.
    else if (task.schedule && !snoozed && missed) meta.push({ icon: 'clock', text: describeSchedule(task.schedule, fmt, now) });
    else if (task.schedule && !snoozed && next !== null && dayDiff(next, now) !== 0) meta.push({ icon: 'clock', text: formatClock(next, fmt) });
    if (placeNames) meta.push({ icon: 'pin', text: placeNames });
    if (meta.length === 0 && task.note) meta.push({ icon: 'note', text: task.note.replace(/\s+/g, ' ') });
  }

  let pill: { text: string; fill: string; ink: string } | null = null;
  if (!task.done) {
    if (missed) pill = { text: t.tasks.missed, fill: color.dangerSoft, ink: color.danger };
    else if (next !== null) {
      const today = dayDiff(next, now) === 0;
      pill = { text: formatSoon(next, now, fmt), fill: today ? color.accentSoft : color.field, ink: today ? color.accentText : color.textSoft };
    }
  }

  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingLeft: 4, paddingRight: space.md }}>
      <Check done={task.done} onToggle={() => onToggle(task.id)} label={task.done ? t.tasks.markNotDone(task.title) : t.tasks.markDone(task.title)} />
      <Tap
        onPress={() => onOpen(task.id)}
        hitSlop={0}
        accessibilityLabel={t.tasks.open(task.title)}
        style={{ flex: 1, minWidth: 0, minHeight: 60, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Txt
            variant="body"
            numberOfLines={2}
            style={task.done ? { color: color.textSoft, textDecorationLine: 'line-through' } : { fontWeight: '500' }}
          >
            {task.title}
          </Txt>
          {meta.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 2 }}>
              {meta.map((item) => (
                <View key={item.icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
                  <Icon name={item.icon} size={13} color={color.textSoft} strokeWidth={2.2} />
                  <Txt variant="secondary" color="textSoft" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {item.text}
                  </Txt>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        {pill ? (
          <View style={{ paddingHorizontal: 10, height: 28, borderRadius: radius.pill, backgroundColor: pill.fill, justifyContent: 'center' }}>
            <Txt variant="time" style={{ color: pill.ink }}>
              {pill.text}
            </Txt>
          </View>
        ) : null}
      </Tap>
    </View>
  );

  return (
    <SwipeRow
      surface={surface}
      right={{
        label: task.done ? t.tasks.swipeUndone : t.tasks.swipeDone,
        icon: task.done ? 'undo' : 'check',
        fill: color.success,
        ink: color.onSuccess,
        run: () => onToggle(task.id),
      }}
      left={onDelete ? { label: t.tasks.swipeDelete, icon: 'trash', fill: color.danger, ink: color.onDanger, run: () => onDelete(task.id) } : undefined}
    >
      {row}
    </SwipeRow>
  );
});
