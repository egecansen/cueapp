import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, ScrollView, View } from 'react-native';

import { Button, Chip, Field, IconButton, shadow } from '../components/controls';
import { Icon } from '../components/Icon';
import { useInsets } from '../components/layout';
import { MapPicker, type MapPickerHandle } from '../components/MapPicker';
import { formatRadius, PLACE_ICON_ORDER, PLACE_ICONS, suggestIcon } from '../components/placeIcons';
import { Tap } from '../components/Tap';
import { Txt } from '../components/Txt';
import { IS_PREVIEW } from '../config';
import { useT } from '../i18n';
import { removePlace } from '../lib/actions';
import { thud } from '../lib/haptics';
import { dismissKeyboard, useKeyboardHeight, useKeyboardMotion } from '../lib/keyboard';
import { requestLocationWhileUsing, requestNotifications, usePermissions } from '../lib/permissions';
import { currentPosition, describeAddress, searchAddress, type Coords } from '../lib/placeLookup';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { freshTone, placeTone, space, TONE_ORDER } from '../theme/tokens';
import type { ID, PlaceIcon, Tone } from '../types';
import { Sheet, SheetActions } from './Sheet';
import { closeSheet, type SheetEntry } from './store';

/** Circles smaller than about 100 m are unreliable for arrival detection on both platforms. */
const RADII = [100, 150, 250, 500, 1000];

/** The web preview has no device location, so new places start from a sample point. */
const PREVIEW_POINT: Coords = { latitude: 40.9903, longitude: 29.0291 };

const withTimeout = <T,>(promise: Promise<T>, fallback: T, ms: number) =>
  Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);

interface PlaceEditSheetProps {
  entry: SheetEntry;
  placeId?: ID;
  /** Told the new or edited place's id once it is saved. */
  onSaved?: (placeId: ID) => void;
}

/**
 * Add or change a place. The map fills the sheet; everything to type or tap is
 * on a panel at the bottom, which rides up with the keyboard.
 */
export function PlaceEditSheet({ entry, placeId, onSaved }: PlaceEditSheetProps) {
  const { color, scheme, tones } = useTheme();
  const t = useT();
  const insets = useInsets();
  const keyboard = useKeyboardMotion();
  // While typing, the panel shrinks to its two fields so it still fits above the keyboard on a small phone.
  const typing = useKeyboardHeight() > 0;

  const isNew = placeId === undefined;
  const existing = useStore((s) => (placeId ? s.places.find((place) => place.id === placeId) : undefined));
  const addPlace = useStore((s) => s.addPlace);
  const updatePlace = useStore((s) => s.updatePlace);
  const notifications = usePermissions((s) => s.notifications);

  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState<PlaceIcon>(existing?.icon ?? 'pin');
  /** Once the user picks an icon, typing a name no longer changes it. */
  const [iconPicked, setIconPicked] = useState(!!existing);
  const [radius, setRadius] = useState(existing?.radius ?? 150);
  const allPlaces = useStore((s) => s.places);
  const [tone, setTone] = useState<Tone>(() => (existing ? placeTone(existing) : freshTone(allPlaces)));
  const [coords, setCoords] = useState<Coords | null>(
    existing ? { latitude: existing.latitude, longitude: existing.longitude } : Platform.OS === 'web' ? PREVIEW_POINT : null,
  );
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<'locating' | 'searching' | 'saving' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const map = useRef<MapPickerHandle>(null);

  // The sheet pads its bottom by the phone's inset (at least 8); the keyboard covers that, so the panel takes it back.
  const bottomPad = Math.max(insets.bottom, space.sm);
  const lift = useMemo(
    () => Animated.add(keyboard.height, Animated.multiply(keyboard.progress, bottomPad)),
    [keyboard.height, keyboard.progress, bottomPad],
  );

  const close = () => closeSheet(entry.key);

  const moveTo = (point: Coords) => {
    setCoords(point);
    setMessage(null);
    map.current?.flyTo(point.latitude, point.longitude);
  };

  const locate = async (quiet = false) => {
    setBusy('locating');
    const allowed = await requestLocationWhileUsing();
    const fix = allowed ? await currentPosition() : null;
    setBusy(null);
    if (fix) moveTo(fix);
    else if (!quiet) setMessage(allowed ? t.place.noLocation : t.place.locationOff);
  };

  // A new place starts where you are: the common case is saving the spot you are standing in.
  useEffect(() => {
    if (isNew && Platform.OS !== 'web') void locate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async () => {
    const text = query.trim();
    if (!text) return;
    dismissKeyboard();
    setBusy('searching');
    // Android only lets an app use its geocoder once location has been allowed.
    if (Platform.OS === 'android') await requestLocationWhileUsing();
    const match = await searchAddress(text);
    setBusy(null);
    if (match) moveTo(match);
    else setMessage(t.place.noResults(text));
  };

  const onNameChange = (text: string) => {
    setName(text);
    if (!iconPicked) setIcon(suggestIcon(text) ?? 'pin');
  };

  const named = name.trim().length > 0;
  const canSave = named && coords !== null && busy !== 'saving';

  const save = async () => {
    if (!canSave || !coords) return;
    thud();
    dismissKeyboard();
    setBusy('saving');
    const moved = !existing || existing.latitude !== coords.latitude || existing.longitude !== coords.longitude;
    const address = moved ? await withTimeout(describeAddress(coords), '', 1500) : existing.address;
    const fields = { name: name.trim(), icon, tone, radius, address, ...coords };
    let savedId = placeId;
    if (placeId) updatePlace(placeId, fields);
    else savedId = addPlace(fields).id;
    if (notifications === 'undetermined') void requestNotifications();
    if (savedId) onSaved?.(savedId);
    close();
  };

  const remove = () => {
    if (!placeId) return;
    close();
    removePlace(placeId);
  };

  return (
    <Sheet entry={entry} title={isNew ? t.place.newTitle : t.place.editTitle} full scroll={false}>
      <View style={{ flex: 1 }}>
        {/* The map stops a little under the panel's rounded top, so the pin sits in the middle of what is visible. */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: Math.max(0, panelHeight - 24) }}>
          <MapPicker
            ref={map}
            latitude={coords?.latitude ?? 39}
            longitude={coords?.longitude ?? 35}
            wide={coords === null}
            radius={radius}
            onMove={(point) => {
              setCoords(point);
              setMessage(null);
            }}
          />
          {IS_PREVIEW ? null : (
            <View
              pointerEvents="none"
              style={[
                { position: 'absolute', top: space.md, left: space.md, right: 76, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: 14, backgroundColor: color.raised },
                shadow(1, scheme),
              ]}
            >
              <Txt variant="caption" color="textSoft">
                {coords === null ? t.place.hintZoom : t.place.hintMove}
              </Txt>
            </View>
          )}
          <View style={[{ position: 'absolute', top: space.md, right: space.md, borderRadius: 24, backgroundColor: color.raised }, shadow(2, scheme)]}>
            {busy === 'locating' ? (
              <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator color={color.accent} />
              </View>
            ) : (
              <IconButton icon="locate" label={t.place.useLocation} kind="tinted" onPress={() => void locate()} />
            )}
          </View>
        </View>

        <Animated.View
          onLayout={(event) => {
            // Measured in its full form only, so the map does not resize each time the keyboard opens.
            if (!typing) setPanelHeight(Math.round(event.nativeEvent.layout.height));
          }}
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              padding: space.lg,
              gap: space.md,
              backgroundColor: color.raised,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              transform: [{ translateY: lift }],
            },
            scheme === 'light' ? { boxShadow: '0 -6px 22px rgba(22, 30, 50, 0.1)' } : null,
          ]}
        >
          <Field
            icon={PLACE_ICONS[icon]}
            value={name}
            onChangeText={onNameChange}
            placeholder={t.place.namePlaceholder}
            accessibilityLabel={t.place.nameLabel}
            maxLength={40}
            returnKeyType="done"
          />
          <Field
            icon="search"
            value={query}
            onChangeText={setQuery}
            placeholder={t.place.searchPlaceholder}
            accessibilityLabel={t.place.searchPlaceholder}
            returnKeyType="search"
            autoCorrect={false}
            onSubmitEditing={() => void search()}
            trailing={busy === 'searching' ? <ActivityIndicator color={color.accent} /> : null}
          />
          {message ? (
            <Txt variant="secondary" color="danger" accessibilityLiveRegion="polite">
              {message}
            </Txt>
          ) : null}

          {typing ? null : (
            <>
              <View style={{ gap: space.sm }}>
                <Txt variant="heading" color="textSoft" style={{ paddingHorizontal: 4 }}>
                  {t.place.radius}
                </Txt>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
                  {RADII.map((metres) => (
                    <Chip key={metres} label={formatRadius(metres)} selected={radius === metres} onPress={() => setRadius(metres)} />
                  ))}
                </ScrollView>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessibilityRole="radiogroup" accessibilityLabel={t.place.colour}>
                {TONE_ORDER.map((option) => {
                  const selected = option === tone;
                  return (
                    <Tap
                      key={option}
                      haptic
                      hitSlop={3}
                      accessibilityRole="radio"
                      accessibilityLabel={t.place.tones[option]}
                      accessibilityState={{ selected, checked: selected }}
                      onPress={() => setTone(option)}
                      style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: selected ? color.text : 'transparent', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: tones[option].fill }} />
                    </Tap>
                  );
                })}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityLabel={t.place.icon}>
                {PLACE_ICON_ORDER.map((option) => {
                  const selected = option === icon;
                  return (
                    <Tap
                      key={option}
                      haptic
                      hitSlop={2}
                      accessibilityLabel={t.place.icons[option]}
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setIcon(option);
                        setIconPicked(true);
                      }}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 23,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: selected ? tones[tone].fill : color.field,
                      }}
                    >
                      <Icon name={PLACE_ICONS[option]} size={21} color={selected ? tones[tone].ink : color.textSoft} strokeWidth={2} />
                    </Tap>
                  );
                })}
              </ScrollView>

              {named ? null : (
                <Txt variant="secondary" color="textSoft" style={{ paddingHorizontal: 4 }}>
                  {t.place.needName}
                </Txt>
              )}
              <SheetActions>
                {isNew ? null : (
                  <Button kind="dangerQuiet" label={t.common.delete} accessibilityLabel={t.place.deleteLabel} onPress={remove} style={{ flex: 1 }} />
                )}
                <Button kind="quiet" label={t.common.cancel} onPress={close} style={{ flex: 1 }} />
                <Button label={isNew ? t.place.save : t.common.save} disabled={!canSave} onPress={() => void save()} style={{ flex: isNew ? 1.6 : 1.3 }} />
              </SheetActions>
            </>
          )}
        </Animated.View>
      </View>
    </Sheet>
  );
}
