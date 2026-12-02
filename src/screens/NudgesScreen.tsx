import { Fragment } from 'react';
import { View } from 'react-native';

import { Toggle } from '../components/controls';
import { Divider, EmptyState, Section, TabScreen } from '../components/layout';
import { Tap } from '../components/Tap';
import { Txt } from '../components/Txt';
import { useNow } from '../hooks/useNow';
import { useFmt, useT } from '../i18n';
import { requestNotifications, usePermissions } from '../lib/permissions';
import { clockLabel, repeatLabel } from '../lib/schedule';
import { openSheet } from '../sheets/store';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

export function NudgesScreen() {
  const { color } = useTheme();
  const t = useT();
  const fmt = useFmt();
  const now = useNow();
  const nudges = useStore((s) => s.nudges);
  const updateNudge = useStore((s) => s.updateNudge);
  const notifications = usePermissions((s) => s.notifications);

  return (
    <TabScreen title={t.nudges.title} below={t.nudges.intro}>
      {nudges.length === 0 ? (
        <EmptyState title={t.nudges.emptyTitle} body={t.nudges.emptyBody} action={{ label: t.nudges.add, icon: 'plus', onPress: () => openSheet({ kind: 'nudge' }) }} />
      ) : (
        <Section>
          {nudges.map((nudge, index) => {
            const name = nudge.label || t.notify.nudgeTitle;
            return (
              <Fragment key={nudge.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: space.lg }}>
                  <Tap
                    onPress={() => openSheet({ kind: 'nudge', nudgeId: nudge.id })}
                    haptic
                    hitSlop={0}
                    accessibilityLabel={t.nudges.open(name)}
                    style={{ flex: 1, minWidth: 0, minHeight: 76, paddingLeft: space.lg, paddingVertical: space.md, gap: 2, opacity: nudge.enabled ? 1 : 0.55 }}
                  >
                    <Txt variant="clock" style={{ color: nudge.enabled ? color.text : color.textSoft }}>
                      {clockLabel(nudge.schedule, fmt)}
                    </Txt>
                    <Txt variant="body" numberOfLines={1}>
                      {name}
                    </Txt>
                    <Txt variant="secondary" color="textSoft" numberOfLines={1}>
                      {nudge.enabled ? repeatLabel(nudge.schedule, fmt, now) : t.nudges.paused}
                    </Txt>
                  </Tap>
                  <Toggle
                    value={nudge.enabled}
                    label={t.nudges.toggle(name)}
                    onChange={(enabled) => {
                      updateNudge(nudge.id, { enabled });
                      if (enabled && notifications === 'undetermined') void requestNotifications();
                    }}
                  />
                </View>
                {index < nudges.length - 1 ? <Divider /> : null}
              </Fragment>
            );
          })}
        </Section>
      )}
    </TabScreen>
  );
}
