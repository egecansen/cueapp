import { memo } from 'react';
import { View } from 'react-native';

import { useT } from '../i18n';
import type { TaskView } from '../lib/grouping';
import { dayDiff, formatClock, formatDayTime, formatSoon, repeatLabel, repeats, type Fmt } from '../lib/schedule';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, placeTone, type Tone } from '../theme/tokens';
import type { Place, Task } from '../types';
import { Check } from './Check';
import { Icon, type IconName } from './Icon';
import { KIND_ICONS, KIND_TONES, PLACE_ICONS } from './placeIcons';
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
  /** Leaving this out turns the swipe-to-delete off. */
  onDelete?: (taskId: string) => void;
  /** Hide the places a task is tied to, where the surroundings already say it. */
  hidePlaces?: boolean;
  /**
   * `card`: the task is a card of its own, its tick to the left of it (the lists on To do).
   * `plain`: a row inside a panel, tick included (inside sheets).
   */
  variant?: 'card' | 'plain';
  /** Background the plain row sits on. */
  surface?: string;
}

/** The colour and icon that say at a glance what kind of reminder a task has. */
export function taskBadge(task: Task, places: Place[]): { tone: Tone; icon: IconName } | null {
  const place = task.placeIds.map((id) => places.find((p) => p.id === id)).find((p): p is Place => !!p);
  if (place) return { tone: placeTone(place), icon: PLACE_ICONS[place.icon] };
  const kind = (task.kinds ?? [])[0];
  if (kind) return { tone: KIND_TONES[kind], icon: KIND_ICONS[kind] };
  if (task.schedule && repeats(task.schedule)) return { tone: 'lavender', icon: 'repeat' };
  if (task.schedule || task.snoozedUntil) return { tone: 'terracotta', icon: 'bell' };
  return null;
}

/** Card gap on the To do lists; the dotted line bridges it. */
export const CARD_GAP = 10;

export const TaskRow = memo(function TaskRow({
  view,
  places,
  now,
  fmt,
  onOpen,
  onToggle,
  onDelete,
  hidePlaces,
  variant = 'card',
  surface,
}: TaskRowProps) {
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
    if (task.schedule && repeats(task.schedule)) meta.push({ icon: 'repeat', text: repeatLabel(task.schedule, fmt, now) });
    if (placeNames) meta.push({ icon: 'pin', text: placeNames });
    if (meta.length === 0 && task.note) meta.push({ icon: 'note', text: task.note.replace(/\s+/g, ' ') });
  }

  // When it reminds: the time, with the day under it when that is not today.
  let when: { top: string | null; main: string; danger: boolean } | null = null;
  if (!task.done) {
    if (missed) when = { top: null, main: t.tasks.missed, danger: true };
    else if (next !== null) {
      const today = dayDiff(next, now) === 0;
      when = {
        top: today ? null : formatSoon(next, now, fmt),
        main: formatClock(next, fmt),
        danger: false,
      };
    }
  }

  const checkLabel = task.done ? t.tasks.markNotDone(task.title) : t.tasks.markDone(task.title);

  const title = (
    <Txt variant="body" numberOfLines={2} style={task.done ? { color: color.textSoft, textDecorationLine: 'line-through' } : { fontWeight: '600' }}>
      {task.title}
    </Txt>
  );
  const metaLine =
    meta.length > 0 ? (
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
    ) : null;

  const swipe = {
    right: {
      label: task.done ? t.tasks.swipeUndone : t.tasks.swipeDone,
      icon: (task.done ? 'undo' : 'check') as IconName,
      fill: color.success,
      ink: color.onSuccess,
      run: () => onToggle(task.id),
    },
    left: onDelete ? { label: t.tasks.swipeDelete, icon: 'trash' as IconName, fill: color.danger, ink: color.onDanger, run: () => onDelete(task.id) } : undefined,
  };

  if (variant === 'plain') {
    return (
      <SwipeRow surface={surface} right={swipe.right} left={swipe.left}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingLeft: 4, paddingRight: space.md }}>
          <Check done={task.done} onToggle={() => onToggle(task.id)} label={checkLabel} />
          <Tap
            onPress={() => onOpen(task.id)}
            hitSlop={0}
            accessibilityLabel={t.tasks.open(task.title)}
            style={{ flex: 1, minWidth: 0, minHeight: 60, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              {title}
              {metaLine}
            </View>
            {when ? (
              <Txt variant="time" style={{ color: when.danger ? color.danger : color.textSoft }}>
                {when.top ?? when.main}
              </Txt>
            ) : null}
          </Tap>
        </View>
      </SwipeRow>
    );
  }

  // A card of its own: the same parts as the plain row, with more air and nothing else.
  return (
    <SwipeRow radius={radius.card - 4} right={swipe.right} left={swipe.left} surface={task.done ? color.bg : color.card}>
      <View
        style={[
          { flexDirection: 'row', alignItems: 'center', minHeight: 68, paddingLeft: 4, paddingRight: space.lg },
          task.done && { borderWidth: 1.5, borderColor: color.line, borderRadius: radius.card - 4 },
        ]}
      >
        <Check done={task.done} onToggle={() => onToggle(task.id)} label={checkLabel} />
        <Tap
          onPress={() => onOpen(task.id)}
          hitSlop={0}
          accessibilityLabel={t.tasks.open(task.title)}
          style={{ flex: 1, minWidth: 0, minHeight: 68, paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            {title}
            {metaLine}
          </View>
          {when ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Txt variant="time" style={{ color: when.danger ? color.danger : color.text, fontSize: 15 }}>
                {when.main}
              </Txt>
              {when.top ? (
                <Txt variant="caption" color="textSoft" numberOfLines={1}>
                  {when.top}
                </Txt>
              ) : null}
            </View>
          ) : null}
        </Tap>
      </View>
    </SwipeRow>
  );
});
