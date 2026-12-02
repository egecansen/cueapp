import { Fragment, useMemo } from 'react';
import { View } from 'react-native';

import { Chip } from '../components/controls';
import { Icon } from '../components/Icon';
import { Banner, Divider, EmptyState, Section, TabScreen } from '../components/layout';
import { formatRadius, KIND_ICONS, PLACE_ICONS } from '../components/placeIcons';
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
import { radius, space } from '../theme/tokens';

export function PlacesScreen() {
  const { color } = useTheme();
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
        <Section>
          {places.map((place, index) => {
            const count = waiting.get(place.id) ?? 0;
            return (
              <Fragment key={place.id}>
                <Tap
                  onPress={() => openSheet({ kind: 'place', placeId: place.id })}
                  haptic
                  hitSlop={0}
                  accessibilityLabel={`${t.places.open(place.name)}, ${t.places.waiting(count)}`}
                  style={{ minHeight: 72, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}
                >
                  <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={PLACE_ICONS[place.icon]} size={22} color={color.accentText} strokeWidth={2} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Txt variant="bodyStrong" numberOfLines={1}>
                      {place.name}
                    </Txt>
                    <Txt variant="secondary" color="textSoft" numberOfLines={1}>
                      {t.places.radius(formatRadius(place.radius))}
                    </Txt>
                  </View>
                  {count > 0 ? (
                    <View style={{ paddingHorizontal: 10, height: 28, borderRadius: radius.pill, backgroundColor: color.accentSoft, justifyContent: 'center' }}>
                      <Txt variant="time" style={{ color: color.accentText }}>
                        {t.places.waiting(count)}
                      </Txt>
                    </View>
                  ) : null}
                  <Icon name="forward" size={18} color={color.textFaint} strokeWidth={2.2} />
                </Tap>
                {index < places.length - 1 ? <Divider inset={space.lg + 46 + space.md} /> : null}
              </Fragment>
            );
          })}
        </Section>
      )}

      <Section title={t.places.kindsTitle} note={t.places.kindsIntro}>
        <View style={{ padding: space.md, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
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
      </Section>
    </TabScreen>
  );
}
