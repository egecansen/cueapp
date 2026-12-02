import { Fragment, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Field, IconButton } from '../components/controls';
import { Icon } from '../components/Icon';
import { Divider } from '../components/layout';
import { formatRadius, PLACE_ICONS } from '../components/placeIcons';
import { TaskRow } from '../components/TaskRow';
import { Txt } from '../components/Txt';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { removeTask, toggleTask } from '../lib/actions';
import { viewTask } from '../lib/grouping';
import { success } from '../lib/haptics';
import { dismissKeyboard } from '../lib/keyboard';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space, placeTone } from '../theme/tokens';
import type { ID } from '../types';
import { Sheet } from './Sheet';
import { closeSheet, openSheet, type SheetEntry } from './store';

/** A saved place: what is waiting there, and a field to add more. */
export function PlaceSheet({ entry, placeId }: { entry: SheetEntry; placeId: ID }) {
  const { color, tones } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const now = useNow();
  const place = useStore((s) => s.places.find((item) => item.id === placeId));
  const places = useStore((s) => s.places);
  const tasks = useStore((s) => s.tasks);
  const addTask = useStore((s) => s.addTask);
  const activeStart = useStore((s) => s.settings.activeStart);
  const activeEnd = useStore((s) => s.settings.activeEnd);
  const [text, setText] = useState('');

  const waiting = useMemo(
    () => tasks.filter((task) => !task.done && task.placeIds.includes(placeId)).map((task) => viewTask(task, { activeStart, activeEnd }, now)),
    [tasks, placeId, activeStart, activeEnd, now],
  );

  const gone = !place;
  useEffect(() => {
    if (gone) closeSheet(entry.key);
  }, [gone, entry.key]);

  if (!place) return null;

  const title = text.trim();
  const add = () => {
    if (!title) return;
    success();
    addTask({ title, placeIds: [placeId] });
    setText('');
  };

  return (
    <Sheet
      entry={entry}
      footer={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Field
            value={text}
            onChangeText={setText}
            placeholder={t.place.addPlaceholder}
            accessibilityLabel={t.place.addPlaceholder}
            maxLength={140}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={add}
            style={{ flex: 1 }}
          />
          {/* With nothing typed there is nothing to add, so the same button puts the sheet away. */}
          {title ? (
            <IconButton icon="send" label={t.common.add} kind="primary" size={52} onPress={add} />
          ) : (
            <IconButton icon="down" label={t.common.close} kind="field" size={52} onPress={() => closeSheet(entry.key)} />
          )}
        </View>
      }
    >
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 4 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: tones[placeTone(place)].fill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={PLACE_ICONS[place.icon]} size={24} color={tones[placeTone(place)].ink} strokeWidth={2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="title" numberOfLines={1} accessibilityRole="header">
              {place.name}
            </Txt>
            <Txt variant="secondary" color="textSoft" numberOfLines={1}>
              {t.places.radius(formatRadius(place.radius))}
            </Txt>
          </View>
          <IconButton
            icon="pencil"
            label={t.place.edit}
            kind="field"
            onPress={() => {
              dismissKeyboard();
              openSheet({ kind: 'placeEdit', placeId });
            }}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <Txt variant="heading" color="textSoft" style={{ paddingHorizontal: 4 }}>
            {t.place.hereTitle}
          </Txt>
          {waiting.length === 0 ? (
            <Txt variant="body" color="textSoft" style={{ paddingHorizontal: 4, paddingVertical: space.sm }}>
              {t.place.empty}
            </Txt>
          ) : (
            <View style={{ backgroundColor: color.field, borderRadius: 18, overflow: 'hidden' }}>
              {waiting.map((view, index) => (
                <Fragment key={view.task.id}>
                  <TaskRow
                    view={view}
                    places={places}
                    now={now}
                    fmt={fmt}
                    hidePlaces
                    variant="plain"
                    surface={color.field}
                    onOpen={(taskId) => {
                      dismissKeyboard();
                      openSheet({ kind: 'task', taskId });
                    }}
                    onToggle={toggleTask}
                    onDelete={removeTask}
                  />
                  {index < waiting.length - 1 ? <Divider inset={52} /> : null}
                </Fragment>
              ))}
            </View>
          )}
        </View>
      </View>
    </Sheet>
  );
}
