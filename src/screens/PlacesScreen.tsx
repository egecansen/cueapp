import { useMemo } from 'react';
import { View } from 'react-native';

import { Banner, EmptyState, TabScreen } from '../components/layout';
import { Chip } from '../components/controls';
import { formatRadius, KIND_ICONS } from '../components/placeIcons';
import { CARD_GAP } from '../components/TaskRow';
import { Tap } from '../components/Tap';
import { Txt } from '../components/Txt';
import { IS_PREVIEW } from '../config';
import { useT } from '../i18n';
import { REGION_LIMIT } from '../lib/geofencing';
import { activeKinds, KIND_ORDER } from '../lib/kinds';
import { requestLocationAlways, usePermissions } from '../lib/permissions';
import { requestSync, useSyncStatus } from '../lib/sync';
import { openSheet } from '../sheets/store';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space, placeTone } from '../theme/tokens';

export function PlacesScreen() {
  const { color, tones } = useTheme();
  const t = useT();
  const places = useStore((s) => s.places);
  const tasks = useStore((s) => s.tasks);
  const background = usePermissions((s) => s.locationBackground);
  const skipped = useSyncStatus((s) => s.places?.skipped ?? 0);

  const waiting = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of tasks) {
      if (task.done) continue;
      for (const id of task.placeIds) counts.set(id, (counts.get(id) ?? 0) + 1);
      for (const kind of task.kinds ?? []) counts.set(`kind:${kind}`, (counts.get(`kind:${kind}`) ?? 0) + 1);
    }
    return counts;
  }, [tasks]);
  const kindsInUse = activeKinds(tasks).length > 0;

  return (
    <TabScreen title={t.places.title} below={t.places.intro}>
      {IS_PREVIEW ? (
        <Banner tone="accent" icon="info" title={t.places.previewTitle} body={t.places.previewBody} />
      ) : (places.length > 0 || kindsInUse) && background !== 'granted' ? (
        <Banner
          icon="pin"
          title={t.places.alwaysTitle}
          body={t.places.alwaysBody}
          action={{ label: t.common.allow, onPress: () => void requestLocationAlways().then(() => requestSync(0)) }}
        />
      ) : null}
      {skipped > 0 ? <Banner icon="warning" title={t.places.tooManyTitle(skipped)} body={t.places.tooManyBody(REGION_LIMIT)} /> : null}

      {places.length === 0 ? (
        <EmptyState
          title={t.places.emptyTitle}
          body={t.places.emptyBody}
          action={{ label: t.places.add, icon: 'plus', onPress: () => openSheet({ kind: 'placeEdit' }) }}
        />
      ) : (
        <View style={{ gap: CARD_GAP }}>
          {places.map((place) => {
            const count = waiting.get(place.id) ?? 0;
            const tone = tones[placeTone(place)];
            return (
              <Tap
                key={place.id}
                onPress={() => openSheet({ kind: 'place', placeId: place.id })}
                haptic
                hitSlop={0}
                accessibilityLabel={`${t.places.open(place.name)}, ${t.places.waiting(count)}`}
                style={{ backgroundColor: tone.fill, borderRadius: 24, paddingHorizontal: space.xl, paddingVertical: space.lg, gap: 4 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md }}>
                  <Txt variant="cardTitle" numberOfLines={1} style={{ flex: 1, color: tone.ink, fontSize: 22, lineHeight: 27 }}>
                    {place.name}
                  </Txt>
                  {count > 0 ? (
                    <Txt variant="label" style={{ color: tone.ink, fontWeight: '600' }}>
                      {t.places.waiting(count)}
                    </Txt>
                  ) : null}
                </View>
                <Txt variant="secondary" numberOfLines={1} style={{ color: tone.inkSoft, fontWeight: '500' }}>
                  {t.places.radius(formatRadius(place.radius))}
                </Txt>
              </Tap>
            );
          })}
        </View>
      )}

      <View style={{ gap: CARD_GAP }}>
        <View style={{ paddingHorizontal: 6, gap: 4 }}>
          <Txt variant="heading" accessibilityRole="header" style={{ fontSize: 17, fontWeight: '700' }}>
            {t.places.kindsTitle}
          </Txt>
          <Txt variant="secondary" color="textSoft">
            {t.places.kindsIntro}
          </Txt>
        </View>
        <View style={{ backgroundColor: color.card, borderRadius: 24, padding: space.md, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {KIND_ORDER.map((kind) => {
            const count = waiting.get(`kind:${kind}`) ?? 0;
            return (
              <Chip
                key={kind}
                label={t.kinds[kind].name}
                detail={count > 0 ? String(count) : undefined}
                accessibilityLabel={count > 0 ? `${t.kinds[kind].any}, ${t.places.waiting(count)}` : t.kinds[kind].any}
                icon={KIND_ICONS[kind]}
                selected={count > 0}
                onPress={() => openSheet({ kind: 'placeKind', placeKind: kind })}
              />
            );
          })}
        </View>
      </View>
    </TabScreen>
  );
}
