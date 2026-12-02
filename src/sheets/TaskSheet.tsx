import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Check } from '../components/Check';
import { Button, Field } from '../components/controls';
import { Row } from '../components/layout';
import { PlaceChips } from '../components/PlaceChips';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { removeTask, toggleTask } from '../lib/actions';
import { dismissKeyboard } from '../lib/keyboard';
import { requestNotifications, usePermissions } from '../lib/permissions';
import { describeSchedule, formatDayTime } from '../lib/schedule';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import type { ID } from '../types';
import { Sheet, SheetActions } from './Sheet';
import { closeSheet, openSheet, type SheetEntry } from './store';

/**
 * One task, opened from the list. Changes are saved as they are made, so there
 * is nothing to confirm: Done only closes the sheet.
 */
export function TaskSheet({ entry, taskId }: { entry: SheetEntry; taskId: ID }) {
  const { color } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const now = useNow();
  const task = useStore((s) => s.tasks.find((item) => item.id === taskId));
  const updateTask = useStore((s) => s.updateTask);
  const notifications = usePermissions((s) => s.notifications);

  const [title, setTitle] = useState(task?.title ?? '');
  const [note, setNote] = useState(task?.note ?? '');
  // The place and kind chips are many; they open on request, like the reminder editor.
  const [placesOpen, setPlacesOpen] = useState(false);
  const places = useStore((s) => s.places);

  // Deleted from somewhere else (a notification button, an undo): nothing left to show.
  const gone = !task;
  useEffect(() => {
    if (gone) closeSheet(entry.key);
  }, [gone, entry.key]);

  if (!task) return null;

  const close = () => closeSheet(entry.key);
  const whereNames = [
    ...task.placeIds.map((id) => places.find((p) => p.id === id)?.name).filter((n): n is string => !!n),
    ...(task.kinds ?? []).map((kind) => t.kinds[kind].any),
  ];
  const snoozed = !task.done && !!task.snoozedUntil && task.snoozedUntil > now;

  const editReminder = () => {
    dismissKeyboard();
    openSheet({
      kind: 'schedule',
      mode: 'task',
      value: task.schedule,
      onPick: (schedule) => {
        updateTask(taskId, { schedule });
        if (schedule && notifications === 'undetermined') void requestNotifications();
      },
    });
  };

  return (
    <Sheet
      entry={entry}
      footer={
        <SheetActions>
          <Button
            kind="dangerQuiet"
            icon="trash"
            label={t.common.delete}
            onPress={() => {
              close();
              removeTask(taskId);
            }}
            style={{ flex: 1 }}
          />
          <Button label={t.common.done} onPress={close} style={{ flex: 1.6 }} />
        </SheetActions>
      }
    >
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 2 }}>
          <View style={{ marginLeft: -8, marginTop: 2 }}>
            <Check
              done={task.done}
              label={task.done ? t.task.markNotDone : t.task.markDone}
              onToggle={() => {
                toggleTask(taskId);
                if (!task.done) close();
              }}
            />
          </View>
          <Field
            large
            multiline
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              // An emptied title is not saved; the task keeps its last real one.
              if (text.trim()) updateTask(taskId, { title: text.trim() });
            }}
            placeholder={t.task.titlePlaceholder}
            accessibilityLabel={t.task.title}
            maxLength={140}
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            style={{ flex: 1 }}
          />
        </View>

        <Field
          icon="note"
          multiline
          value={note}
          onChangeText={(text) => {
            setNote(text);
            updateTask(taskId, { note: text.trim() });
          }}
          placeholder={t.compose.notePlaceholder}
          accessibilityLabel={t.compose.note}
          maxLength={400}
        />

        <View style={{ backgroundColor: color.field, borderRadius: 18, overflow: 'hidden' }}>
          <Row
            icon="bell"
            title={t.task.reminder}
            subtitle={task.schedule ? describeSchedule(task.schedule, fmt, now) : t.task.noReminder}
            chevron
            onPress={editReminder}
            divider={snoozed}
          />
          {snoozed && task.snoozedUntil ? (
            <Row
              icon="snooze"
              title={t.tasks.snoozedUntil(formatDayTime(task.snoozedUntil, now, fmt))}
              right={<Button small kind="quiet" label={t.common.cancel} accessibilityLabel={t.task.cancelSnooze} onPress={() => updateTask(taskId, { snoozedUntil: null })} style={{ backgroundColor: color.card }} />}
              divider={false}
            />
          ) : null}
        </View>

        <View style={{ backgroundColor: color.field, borderRadius: 18, overflow: 'hidden' }}>
          <Row
            icon="pin"
            title={t.task.places}
            subtitle={whereNames.length > 0 ? whereNames.join(', ') : t.task.nowhere}
            chevron
            onPress={() => setPlacesOpen((open) => !open)}
            divider={false}
          />
        </View>

        {placesOpen ? (
          <PlaceChips
            selected={task.placeIds}
            onChange={(placeIds) => updateTask(taskId, { placeIds })}
            kinds={task.kinds ?? []}
            onKindsChange={(kinds) => updateTask(taskId, { kinds })}
            onNew={() => {
              dismissKeyboard();
              openSheet({
                kind: 'placeEdit',
                onSaved: (id) => {
                  const current = useStore.getState().tasks.find((item) => item.id === taskId);
                  if (current && !current.placeIds.includes(id)) updateTask(taskId, { placeIds: [...current.placeIds, id] });
                },
              });
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
}
