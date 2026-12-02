import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, type TextInputInstance } from 'react-native';

import { Chip, Field, IconButton } from '../components/controls';
import { Icon } from '../components/Icon';
import { PlaceChips } from '../components/PlaceChips';
import { PresetChips } from '../components/PresetChips';
import { Txt } from '../components/Txt';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { success } from '../lib/haptics';
import { dismissKeyboard } from '../lib/keyboard';
import { requestNotifications, usePermissions } from '../lib/permissions';
import { describeSchedule } from '../lib/schedule';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import type { ID, PlaceKind, Schedule } from '../types';
import { Sheet } from './Sheet';
import { closeSheet, openSheet, useUI, type SheetEntry } from './store';

/**
 * Quick add. The text field sits directly on the keyboard with the send button
 * beside it, and the sheet stays open after each task, so a shopping list is
 * type, send, type, send. A reminder or a place is one tap on a chip.
 */
export function ComposeSheet({ entry, placeId, placeKind }: { entry: SheetEntry; placeId?: ID; placeKind?: PlaceKind }) {
  const { color } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const now = useNow();
  const places = useStore((s) => s.places);
  const addTask = useStore((s) => s.addTask);
  const notifications = usePermissions((s) => s.notifications);
  const isTop = useUI((s) => s.sheets.filter((sheet) => !sheet.closing).at(-1)?.key === entry.key);

  const [title, setTitle] = useState('');
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [placeIds, setPlaceIds] = useState<ID[]>(placeId ? [placeId] : []);
  const [kinds, setKinds] = useState<PlaceKind[]>(placeKind ? [placeKind] : []);
  const [panel, setPanel] = useState<'when' | 'where' | null>(null);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const input = useRef<TextInputInstance>(null);

  // Coming back from the reminder editor or a new place: put the cursor back where it was.
  const wasTop = useRef(true);
  useEffect(() => {
    if (isTop && !wasTop.current) input.current?.focus();
    wasTop.current = isTop;
  }, [isTop]);

  useEffect(() => {
    if (!lastAdded) return;
    const timer = setTimeout(() => setLastAdded(null), 2600);
    return () => clearTimeout(timer);
  }, [lastAdded]);

  const text = title.trim();
  const chosenPlaces = places.filter((place) => placeIds.includes(place.id));

  const add = () => {
    if (!text) return;
    success();
    addTask({ title: text, schedule, placeIds: chosenPlaces.map((place) => place.id), kinds });
    // The first reminder is the moment the permission question makes sense.
    if (schedule && notifications === 'undetermined') void requestNotifications();
    setTitle('');
    // A time belongs to one task; a place usually holds for the whole list being typed.
    setSchedule(null);
    setPanel(null);
    setLastAdded(text);
  };

  const openEditor = () => {
    dismissKeyboard();
    openSheet({ kind: 'schedule', mode: 'task', value: schedule, onPick: setSchedule });
  };

  const newPlace = () => {
    dismissKeyboard();
    openSheet({ kind: 'placeEdit', onSaved: (id) => setPlaceIds((ids) => (ids.includes(id) ? ids : [...ids, id])) });
  };

  const whereNames = [...chosenPlaces.map((p) => p.name), ...kinds.map((kind) => t.kinds[kind].any)];
  const placeLabel = whereNames.length === 0 ? t.compose.where : whereNames.length <= 2 ? whereNames.join(', ') : `${whereNames[0]} +${whereNames.length - 1}`;

  return (
    // The field and its two chips stay put; when a small phone's keyboard leaves little room,
    // only the panel of choices under them scrolls.
    <Sheet entry={entry} scroll={false}>
      <View style={{ flexShrink: 1, minHeight: 0, gap: space.md, paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg }}>
        {lastAdded ? (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 }}>
            <Icon name="check" size={15} color={color.accentText} strokeWidth={2.8} />
            <Txt variant="secondary" numberOfLines={1} style={{ color: color.accentText, flex: 1 }}>
              {t.toast.added(lastAdded)}
            </Txt>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Field
            ref={input}
            large
            value={title}
            onChangeText={setTitle}
            placeholder={t.compose.placeholder}
            accessibilityLabel={t.compose.placeholder}
            autoFocus
            maxLength={140}
            returnKeyType="done"
            // Keep the keyboard up after each task, ready for the next one.
            submitBehavior="submit"
            onSubmitEditing={add}
            style={{ flex: 1 }}
          />
          {/* With nothing typed there is nothing to send, so the same button puts the sheet away. */}
          {text ? (
            <IconButton icon="send" label={t.compose.send} kind="primary" size={52} onPress={add} />
          ) : (
            <IconButton icon="down" label={t.common.close} kind="field" size={52} onPress={() => closeSheet(entry.key)} />
          )}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Chip
            icon="clock"
            label={schedule ? describeSchedule(schedule, fmt, now) : t.compose.remind}
            selected={!!schedule || panel === 'when'}
            onPress={() => setPanel(panel === 'when' ? null : 'when')}
            onClear={schedule ? () => setSchedule(null) : undefined}
            clearLabel={t.compose.clearReminder}
          />
          <Chip
            icon="pin"
            label={placeLabel}
            selected={whereNames.length > 0 || panel === 'where'}
            onPress={() => setPanel(panel === 'where' ? null : 'where')}
          />
        </View>

        {panel ? (
          // The choices for whichever chip is open, set apart on their own panel.
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1, backgroundColor: color.field, borderRadius: 22 }}
            contentContainerStyle={{ padding: space.md }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {panel === 'when' ? (
              <PresetChips
                mode="task"
                on="field"
                value={schedule}
                now={now}
                onPick={(next) => {
                  setSchedule(next);
                  setPanel(null);
                }}
                onCustom={openEditor}
              />
            ) : (
              <PlaceChips on="field" selected={placeIds} onChange={setPlaceIds} kinds={kinds} onKindsChange={setKinds} onNew={newPlace} />
            )}
          </ScrollView>
        ) : null}
      </View>
    </Sheet>
  );
}
