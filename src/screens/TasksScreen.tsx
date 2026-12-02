import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';

import { Check } from '../components/Check';
import { Button } from '../components/controls';
import type { IconName } from '../components/Icon';
import { Banner, EmptyState, TabScreen } from '../components/layout';
import { Tap } from '../components/Tap';
import { CARD_GAP, TaskRow, taskBadge } from '../components/TaskRow';
import { Txt } from '../components/Txt';
import { IS_PREVIEW } from '../config';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { clearCompleted, removeTask, toggleTask } from '../lib/actions';
import { groupTasks, nextDays, remindersOn, upNext, type TaskView } from '../lib/grouping';
import { requestExactAlarms, requestNotifications, usePermissions } from '../lib/permissions';
import { dayDiff, formatClock, formatDateLong, formatDay, repeatLabel, repeats } from '../lib/schedule';
import { requestSync, useSyncStatus } from '../lib/sync';
import { openSheet } from '../sheets/store';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

/** How many finished tasks to draw when "Done" is opened. Older ones are still there, and Clear removes them all. */
const DONE_SHOWN = 40;

export function TasksScreen() {
  const { color } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const now = useNow();
  const tasks = useStore((s) => s.tasks);
  const places = useStore((s) => s.places);
  const nudges = useStore((s) => s.nudges);
  const activeStart = useStore((s) => s.settings.activeStart);
  const activeEnd = useStore((s) => s.settings.activeEnd);
  const notifications = usePermissions((s) => s.notifications);
  const exactAlarms = usePermissions((s) => s.exactAlarms);
  const dropped = useSyncStatus((s) => s.alerts?.dropped ?? 0);
  const [showDone, setShowDone] = useState(false);
  /** A day picked on the strip, or null for the full list. */
  const [day, setDay] = useState<number | null>(null);

  const hours = useMemo(() => ({ activeStart, activeEnd }), [activeStart, activeEnd]);
  const groups = useMemo(() => groupTasks(tasks, hours, now), [tasks, hours, now]);
  const next = upNext(groups);
  const days = useMemo(() => nextDays(now), [now]);
  const counts = useMemo(() => days.map((d) => remindersOn(tasks, hours, d, now).length), [days, tasks, hours, now]);
  const picked = useMemo(() => (day === null ? [] : remindersOn(tasks, hours, day, now)), [day, tasks, hours, now]);

  const open = useCallback((taskId: string) => openSheet({ kind: 'task', taskId }), []);

  const expectsAlerts = tasks.some((task) => !task.done && (task.schedule || task.placeIds.length > 0 || (task.kinds ?? []).length > 0)) || nudges.some((n) => n.enabled);
  const timed = tasks.some((task) => !task.done && task.schedule) || nudges.some((n) => n.enabled);
  const allow = (ask: () => Promise<boolean>) => () => {
    void ask().then(() => requestSync(0));
  };

  const cards = (items: TaskView[]) =>
    items.map((view) => (
      <TaskRow
        key={view.task.id}
        view={view}
        places={places}
        now={now}
        fmt={fmt}
        onOpen={open}
        onToggle={toggleTask}
        onDelete={removeTask}
      />
    ));

  const section = (title: string, items: TaskView[], action?: ReactNode) =>
    items.length === 0 ? null : (
      <ListSection title={title} action={action}>
        {cards(items)}
      </ListSection>
    );

  // The task on the "up next" card is not listed again below it.
  const withoutNext = (items: TaskView[]) => (next ? items.filter((view) => view.task.id !== next.task.id) : items);

  const header = (
    <View style={{ gap: space.xl }}>
      <DateHeader now={now} summary={tasks.length > 0 ? t.tasks.summary(groups.open, groups.dueToday) : undefined} />
      {next ? <NextUpCard view={next} now={now} onOpen={open} onToggle={toggleTask} /> : null}
      <DayStrip days={days} counts={counts} now={now} selected={day} onSelect={(d) => setDay(d === day ? null : d)} />
    </View>
  );

  return (
    <TabScreen header={header}>
      {!IS_PREVIEW && expectsAlerts && notifications !== 'granted' ? (
        <Banner icon="bellOff" title={t.tasks.alertsOffTitle} body={t.tasks.alertsOffBody} action={{ label: t.common.turnOn, onPress: allow(requestNotifications) }} />
      ) : null}
      {Platform.OS === 'android' && timed && notifications === 'granted' && exactAlarms === 'denied' ? (
        <Banner icon="clock" title={t.tasks.lateTitle} body={t.tasks.lateBody} action={{ label: t.common.allow, onPress: allow(requestExactAlarms) }} />
      ) : null}
      {dropped > 0 ? <Banner icon="warning" title={t.tasks.droppedTitle(dropped)} body={t.tasks.droppedBody} /> : null}

      {day !== null ? (
        <ListSection
          title={formatDateLong(day, fmt)}
          action={<LinkButton label={t.tasks.showAll} onPress={() => setDay(null)} />}
        >
          {picked.length === 0 ? (
            <Txt variant="body" color="textSoft" style={{ paddingHorizontal: 6, paddingVertical: space.sm }}>
              {t.tasks.dayEmpty}
            </Txt>
          ) : (
            cards(picked.map(({ task, at }) => ({ task, next: at, missed: false, snoozed: !!task.snoozedUntil && task.snoozedUntil === at })))
          )}
        </ListSection>
      ) : (
        <>
          {groups.open === 0 ? (
            <EmptyState
              title={t.tasks.emptyTitle}
              body={t.tasks.emptyBody}
              action={{ label: t.tasks.emptyAction, icon: 'plus', onPress: () => openSheet({ kind: 'compose' }) }}
            />
          ) : null}
          {section(t.tasks.sectionOverdue, groups.missed)}
          {section(t.tasks.sectionToday, withoutNext(groups.today))}
          {section(t.tasks.sectionUpcoming, withoutNext(groups.upcoming))}
          {section(t.tasks.sectionPlaces, groups.places)}
          {section(t.tasks.sectionAnytime, groups.anytime)}

          {groups.done.length > 0 ? (
            showDone ? (
              section(
                t.tasks.sectionDone,
                groups.done.slice(0, DONE_SHOWN),
                <View style={{ flexDirection: 'row', gap: space.lg }}>
                  <LinkButton label={t.tasks.clearDone} accessibilityLabel={t.settings.clearCompleted} danger onPress={clearCompleted} />
                  <LinkButton label={t.common.less} accessibilityLabel={t.tasks.hideDone} onPress={() => setShowDone(false)} />
                </View>,
              )
            ) : (
              <Button
                kind="quiet"
                small
                icon="down"
                label={t.tasks.showDone(groups.done.length)}
                onPress={() => setShowDone(true)}
                style={{ alignSelf: 'center', borderColor: color.line }}
              />
            )
          ) : null}
        </>
      )}
    </TabScreen>
  );
}

/** The date set large: the one bold thing on the screen. */
function DateHeader({ now, summary }: { now: number; summary?: string }) {
  const t = useT();
  const d = new Date(now);
  return (
    <View style={{ paddingHorizontal: 6 }} accessible accessibilityRole="header" accessibilityLabel={formatDateLong(now, { use24h: true, w: t.time })}>
      <Txt variant="bodyStrong" color="textSoft">
        {t.time.weekdayLong[d.getDay()]}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
        <Txt variant="hero">{d.getDate()}</Txt>
        <Txt variant="month" style={{ marginBottom: 8 }}>
          {t.time.monthLong[d.getMonth()].toLocaleUpperCase(t.lang === 'tr' ? 'tr-TR' : 'en-GB')}
        </Txt>
      </View>
      {summary ? (
        <Txt variant="body" color="textSoft" style={{ marginTop: 4 }}>
          {summary}
        </Txt>
      ) : null}
    </View>
  );
}

/** The soonest reminder as a big colour card, in the colour of its place or kind. */
function NextUpCard({ view, now, onOpen, onToggle }: { view: TaskView; now: number; onOpen: (taskId: string) => void; onToggle: (taskId: string) => void }) {
  const { tones } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const places = useStore((s) => s.places);
  const { task, next } = view;
  if (next === null) return null;
  const tone = tones[taskBadge(task, places)?.tone ?? 'terracotta'];

  const facts: { icon: IconName; text: string }[] = [];
  if (task.schedule && repeats(task.schedule)) facts.push({ icon: 'repeat', text: repeatLabel(task.schedule, fmt, now) });
  const where = [
    ...task.placeIds.map((id) => places.find((p) => p.id === id)?.name).filter((n): n is string => !!n),
    ...(task.kinds ?? []).map((kind) => t.kinds[kind].any),
  ];
  if (where.length) facts.push({ icon: 'pin', text: where.join(', ') });

  const fact = facts[0];
  return (
    <View style={{ backgroundColor: tone.fill, borderRadius: 24, flexDirection: 'row', alignItems: 'center', paddingLeft: 6 }}>
      <Check done={false} onToggle={() => onToggle(task.id)} label={t.tasks.markDone(task.title)} ring={tone.ink} />
      <Tap
        onPress={() => onOpen(task.id)}
        haptic
        hitSlop={0}
        accessibilityLabel={`${t.tasks.upNext}: ${task.title}, ${formatDay(next, now, fmt)} ${formatClock(next, fmt)}`}
        style={{ flex: 1, minWidth: 0, paddingLeft: 2, paddingRight: space.xl, paddingVertical: space.lg, gap: 6 }}
      >
        <Txt variant="caption" style={{ color: tone.inkSoft }}>
          {dayDiff(next, now) === 0 ? t.tasks.upNext : `${t.tasks.upNext}, ${formatDay(next, now, fmt, true)}`}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md }}>
          <Txt variant="cardTitle" numberOfLines={2} style={{ flex: 1, color: tone.ink, fontSize: 22, lineHeight: 27 }}>
            {task.title}
          </Txt>
          <Txt variant="clock" style={{ color: tone.ink, fontSize: 22, lineHeight: 27 }}>
            {formatClock(next, fmt)}
          </Txt>
        </View>
        {fact ? (
          <Txt variant="secondary" numberOfLines={1} style={{ color: tone.inkSoft, fontWeight: '500' }}>
            {fact.text}
          </Txt>
        ) : null}
      </Tap>
    </View>
  );
}

/** The next seven days. Picking one lists its reminders. */
function DayStrip({ days, counts, now, selected, onSelect }: { days: number[]; counts: number[]; now: number; selected: number | null; onSelect: (day: number) => void }) {
  const { color } = useTheme();
  const t = useT();
  const fmt = useFmt();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {days.map((d, i) => {
        const date = new Date(d);
        const isSelected = selected === d;
        const isToday = dayDiff(d, now) === 0;
        return (
          <Tap
            key={d}
            onPress={() => onSelect(d)}
            haptic
            hitSlop={2}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={t.tasks.dayButton(formatDateLong(d, fmt), counts[i])}
            style={{ alignItems: 'center', gap: 4, minWidth: 42 }}
          >
            <Txt variant="caption" style={{ color: color.textSoft }}>
              {t.time.weekdayShort[date.getDay()]}
            </Txt>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isSelected ? color.primary : 'transparent',
              }}
            >
              <Txt variant="bodyStrong" style={{ color: isSelected ? color.onPrimary : isToday ? color.accentText : color.text, fontVariant: ['tabular-nums'] }}>
                {date.getDate()}
              </Txt>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** A heading over a run of cards. */
function ListSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: CARD_GAP }}>
      <View style={{ minHeight: 28, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Txt variant="heading" accessibilityRole="header" style={{ flex: 1, fontSize: 17, fontWeight: '700' }}>
          {title}
        </Txt>
        {action}
      </View>
      {children}
    </View>
  );
}

function LinkButton({ label, onPress, danger, accessibilityLabel }: { label: string; onPress: () => void; danger?: boolean; accessibilityLabel?: string }) {
  const { color } = useTheme();
  return (
    <Tap onPress={onPress} haptic accessibilityLabel={accessibilityLabel ?? label} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Txt variant="heading" style={{ color: danger ? color.danger : color.accentText }}>
        {label}
      </Txt>
    </Tap>
  );
}
