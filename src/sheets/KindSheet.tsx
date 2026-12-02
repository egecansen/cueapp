import { Fragment, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Field, IconButton } from '../components/controls';
import { Icon } from '../components/Icon';
import { Divider } from '../components/layout';
import { formatRadius, KIND_ICONS, KIND_TONES } from '../components/placeIcons';
import { TaskRow } from '../components/TaskRow';
import { Txt } from '../components/Txt';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { removeTask, toggleTask } from '../lib/actions';
import { viewTask } from '../lib/grouping';
import { success } from '../lib/haptics';
import { dismissKeyboard } from '../lib/keyboard';
import { distance } from '../lib/kinds';
import { requestSync, useSyncStatus } from '../lib/sync';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import type { PlaceKind } from '../types';
import { Sheet } from './Sheet';
import { closeSheet, openSheet, type SheetEntry } from './store';

const LETTERS = 'ABCDEFGH';

/** "Any pharmacy": what is waiting for one, and which ones nearby the phone is watching. */
export function KindSheet({ entry, placeKind }: { entry: SheetEntry; placeKind: PlaceKind }) {
  const { color, tones } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const now = useNow();
  const tasks = useStore((s) => s.tasks);
  const places = useStore((s) => s.places);
  const addTask = useStore((s) => s.addTask);
  const activeStart = useStore((s) => s.settings.activeStart);
  const activeEnd = useStore((s) => s.settings.activeEnd);
  const report = useSyncStatus((s) => s.places);
  const [text, setText] = useState('');
  const words = t.kinds[placeKind];

  // The watched spots are only known after a sync; ask for one in case this kind was just switched on.
  useEffect(() => {
    requestSync(0);
  }, []);

  const waiting = useMemo(
    () => tasks.filter((task) => !task.done && (task.kinds ?? []).includes(placeKind)).map((task) => viewTask(task, { activeStart, activeEnd }, now)),
    [tasks, placeKind, activeStart, activeEnd, now],
  );

  const nearby = report?.nearby ?? null;
  const spots = useMemo(() => {
    if (!nearby?.center) return [];
    const center = nearby.center;
    return nearby.spots
      .filter((spot) => spot.kind === placeKind)
      .map((spot) => ({ spot, metres: Math.round(distance(center, spot) / 10) * 10 }))
      .sort((a, b) => a.metres - b.metres);
  }, [nearby, placeKind]);

  let status: { text: string; warn: boolean } | null = null;
  if (report?.reason === 'permission') status = { text: t.kind.noPermission, warn: true };
  else if (nearby?.status === 'preview') status = { text: t.kind.sample, warn: false };
  else if ((nearby?.status === 'failed' || nearby?.status === 'paused') && spots.length === 0) status = { text: t.kind.lookupFailed, warn: true };
  else if (nearby && waiting.length > 0) status = { text: t.kind.watching(spots.length), warn: false };

  const title = text.trim();
  const add = () => {
    if (!title) return;
    success();
    addTask({ title, kinds: [placeKind] });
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
            placeholder={t.kind.addPlaceholder}
            accessibilityLabel={t.kind.addPlaceholder}
            maxLength={140}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={add}
            style={{ flex: 1 }}
          />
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
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: tones[KIND_TONES[placeKind]].fill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={KIND_ICONS[placeKind]} size={24} color={tones[KIND_TONES[placeKind]].ink} strokeWidth={2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="title" numberOfLines={1} accessibilityRole="header">
              {words.any}
            </Txt>
            {status ? (
              <Txt variant="secondary" style={{ color: status.warn ? color.warn : color.textSoft }}>
                {status.text}
              </Txt>
            ) : null}
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Txt variant="heading" color="textSoft" style={{ paddingHorizontal: 4 }}>
            {t.kind.waitingTitle}
          </Txt>
          {waiting.length === 0 ? (
            <Txt variant="body" color="textSoft" style={{ paddingHorizontal: 4, paddingVertical: space.sm }}>
              {t.kind.empty}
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

        {waiting.length > 0 && spots.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <Txt variant="heading" color="textSoft" style={{ paddingHorizontal: 4 }}>
              {t.kind.nearest}
            </Txt>
            <View style={{ backgroundColor: color.field, borderRadius: 18, overflow: 'hidden' }}>
              {spots.slice(0, 5).map(({ spot, metres }, index, shown) => {
                const name = spot.name || (nearby?.status === 'preview' ? `${words.name} ${LETTERS[index]}` : t.kind.unnamed);
                return (
                  <Fragment key={`${spot.kind}:${spot.id}`}>
                    <View style={{ minHeight: 52, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                      <Icon name="pin" size={16} color={color.textSoft} strokeWidth={2.1} />
                      <Txt variant="body" numberOfLines={1} style={{ flex: 1, color: spot.name || nearby?.status === 'preview' ? color.text : color.textSoft }}>
                        {name}
                      </Txt>
                      <Txt variant="time" color="textSoft">
                        {t.kind.away(formatRadius(Math.max(10, metres)))}
                      </Txt>
                    </View>
                    {index < shown.length - 1 ? <Divider inset={space.lg + 16 + space.md} /> : null}
                  </Fragment>
                );
              })}
            </View>
            <Txt variant="caption" color="textSoft" style={{ paddingHorizontal: 4, fontWeight: '400' }}>
              {t.kind.note}
            </Txt>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}
