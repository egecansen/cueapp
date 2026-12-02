import { View } from 'react-native';

import { useT } from '../i18n';
import { KIND_ORDER } from '../lib/kinds';
import { useStore } from '../store/store';
import { space } from '../theme/tokens';
import type { ID, PlaceKind } from '../types';
import { Chip } from './controls';
import { KIND_ICONS, PLACE_ICONS } from './placeIcons';
import { Txt } from './Txt';

interface PlaceChipsProps {
  selected: ID[];
  onChange: (placeIds: ID[]) => void;
  /** Kinds of place ("any pharmacy") switched on for the task. */
  kinds: PlaceKind[];
  onKindsChange: (kinds: PlaceKind[]) => void;
  /** Open the editor for a place that is not saved yet. */
  onNew: () => void;
  /** What the chips sit on (see Chip). */
  on?: 'card' | 'field';
}

/**
 * Where a task should remind you: any number of saved places, and any number
 * of kinds of place, of which Cue watches whichever ones are nearest.
 */
export function PlaceChips({ selected, onChange, kinds, onKindsChange, onNew, on }: PlaceChipsProps) {
  const t = useT();
  const places = useStore((s) => s.places);
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.sm }}>
        <Txt variant="caption" color="textSoft" style={{ paddingHorizontal: 4 }}>
          {t.compose.savedPlaces}
        </Txt>
        {places.length === 0 ? (
          <Txt variant="secondary" color="textSoft" style={{ paddingHorizontal: 4 }}>
            {t.compose.noPlaces}
          </Txt>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {places.map((place) => (
            <Chip
              key={place.id}
              label={place.name}
              icon={PLACE_ICONS[place.icon]}
              selected={selected.includes(place.id)}
              onPress={() => onChange(toggle(selected, place.id))}
              on={on}
            />
          ))}
          <Chip label={t.compose.newPlace} icon="plus" onPress={onNew} on={on} />
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Txt variant="caption" color="textSoft" style={{ paddingHorizontal: 4 }}>
          {t.compose.anyKind}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {KIND_ORDER.map((kind) => (
            <Chip
              key={kind}
              label={t.kinds[kind].name}
              accessibilityLabel={t.kinds[kind].any}
              icon={KIND_ICONS[kind]}
              selected={kinds.includes(kind)}
              onPress={() => onKindsChange(toggle(kinds, kind))}
              on={on}
            />
          ))}
        </View>
        <Txt variant="caption" color="textSoft" style={{ paddingHorizontal: 4, fontWeight: '400' }}>
          {t.compose.kindsNote}
        </Txt>
      </View>
    </View>
  );
}
