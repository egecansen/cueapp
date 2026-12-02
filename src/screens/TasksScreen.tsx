import { Fragment, useCallback, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';

import { Button } from '../components/controls';
import { Banner, Divider, EmptyState, Section, TabScreen } from '../components/layout';
import { Tap } from '../components/Tap';
import { TaskRow } from '../components/TaskRow';
import { Txt } from '../components/Txt';
import { IS_PREVIEW } from '../config';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { clearCompleted, removeTask, toggleTask } from '../lib/actions';
import { groupTasks, type TaskView } from '../lib/grouping';
import { requestExactAlarms, requestNotifications, usePermissions } from '../lib/permissions';
import { formatDateLong } from '../lib/schedule';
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

  const groups = useMemo(() => groupTasks(tasks, { activeStart, activeEnd }, now), [tasks, activeStart, activeEnd, now]);

  const open = useCallback((taskId: string) => openSheet({ kind: 'task', taskId }), []);

  // Anything that is supposed to make the phone speak up.
  const expectsAlerts = tasks.some((task) => !task.done && (task.schedule || task.placeIds.length > 0)) || nudges.some((nudge) => nudge.enabled);
  const timed = tasks.some((task) => !task.done && task.schedule) || nudges.some((nudge) => nudge.enabled);

  const allow = (ask: () => Promise<boolean>) => () => {
    void ask().then(() => requestSync(0));
  };

  const group = (title: string, items: TaskView[]) =>
    items.length === 0 ? null : (
      <Section title={title}>
        {items.map((view, index) => (
          <Fragment key={view.task.id}>
            <TaskRow view={view} places={places} now={now} fmt={fmt} onOpen={open} onToggle={toggleTask} onDelete={removeTask} />
            {index < items.length - 1 ? <Divider inset={52} /> : null}
          </Fragment>
        ))}
      </Section>
    );

  const done = groups.done.slice(0, DONE_SHOWN);

  return (
    <TabScreen title={t.tasks.title} above={formatDateLong(now, fmt)} below={tasks.length > 0 ? t.tasks.summary(groups.open, groups.dueToday) : undefined}>
      {!IS_PREVIEW && expectsAlerts && notifications !== 'granted' ? (
        <Banner
          icon="bellOff"
          title={t.tasks.alertsOffTitle}
          body={t.tasks.alertsOffBody}
          action={{ label: t.common.turnOn, onPress: allow(requestNotifications) }}
        />
      ) : null}
      {Platform.OS === 'android' && timed && notifications === 'granted' && exactAlarms === 'denied' ? (
        <Banner icon="clock" title={t.tasks.lateTitle} body={t.tasks.lateBody} action={{ label: t.common.allow, onPress: allow(requestExactAlarms) }} />
      ) : null}
      {dropped > 0 ? <Banner icon="warning" title={t.tasks.droppedTitle(dropped)} body={t.tasks.droppedBody} /> : null}

      {groups.open === 0 ? (
        <EmptyState
          title={t.tasks.emptyTitle}
          body={t.tasks.emptyBody}
          action={{ label: t.tasks.emptyAction, icon: 'plus', onPress: () => openSheet({ kind: 'compose' }) }}
        />
      ) : null}

      {group(t.tasks.sectionOverdue, groups.missed)}
      {group(t.tasks.sectionToday, groups.today)}
      {group(t.tasks.sectionUpcoming, groups.upcoming)}
      {group(t.tasks.sectionPlaces, groups.places)}
      {group(t.tasks.sectionAnytime, groups.anytime)}

      {groups.done.length > 0 ? (
        showDone ? (
          <Section
            title={t.tasks.sectionDone}
            action={
              <View style={{ flexDirection: 'row', gap: space.lg }}>
                <Tap onPress={clearCompleted} haptic accessibilityLabel={t.settings.clearCompleted} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Txt variant="heading" style={{ color: color.danger }}>
                    {t.tasks.clearDone}
                  </Txt>
                </Tap>
                <Tap onPress={() => setShowDone(false)} haptic accessibilityLabel={t.tasks.hideDone} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Txt variant="heading" style={{ color: color.accentText }}>
                    {t.common.less}
                  </Txt>
                </Tap>
              </View>
            }
          >
            {done.map((view, index) => (
              <Fragment key={view.task.id}>
                <TaskRow view={view} places={places} now={now} fmt={fmt} onOpen={open} onToggle={toggleTask} onDelete={removeTask} />
                {index < done.length - 1 ? <Divider inset={52} /> : null}
              </Fragment>
            ))}
          </Section>
        ) : (
          <Button kind="quiet" small icon="down" label={t.tasks.showDone(groups.done.length)} onPress={() => setShowDone(true)} style={{ alignSelf: 'center', backgroundColor: color.card }} />
        )
      ) : null}
    </TabScreen>
  );
}
