import { View } from 'react-native';

import { Toggle } from '../components/controls';
import { EmptyState, TabScreen } from '../components/layout';
import { CARD_GAP } from '../components/TaskRow';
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
        <View style={{ gap: CARD_GAP }}>
          {nudges.map((nudge) => {
            const name = nudge.label || t.notify.nudgeTitle;
            const ink = nudge.enabled ? color.text : color.textSoft;
            return (
              <View key={nudge.id} style={{ backgroundColor: color.card, borderRadius: 24, flexDirection: 'row', alignItems: 'stretch', overflow: 'hidden' }}>
                <Tap
                  onPress={() => openSheet({ kind: 'nudge', nudgeId: nudge.id })}
                  haptic
                  hitSlop={0}
                  accessibilityLabel={t.nudges.open(name)}
                  style={{ flex: 1, minWidth: 0, minHeight: 84, paddingHorizontal: space.xl, paddingVertical: space.md, gap: 2 }}
                >
                  <Txt variant="clock" style={{ color: ink }}>
                    {clockLabel(nudge.schedule, fmt)}
                  </Txt>
                  <Txt variant="body" numberOfLines={2} style={{ color: ink }}>
                    {name}
                  </Txt>
                  <Txt variant="secondary" color="textSoft" numberOfLines={1}>
                    {nudge.enabled ? repeatLabel(nudge.schedule, fmt, now) : t.nudges.paused}
                  </Txt>
                </Tap>
                <View style={{ justifyContent: 'center', paddingHorizontal: space.lg }}>
                  <Toggle
                    value={nudge.enabled}
                    label={t.nudges.toggle(name)}
                    onChange={(enabled) => {
                      updateNudge(nudge.id, { enabled });
                      if (enabled && notifications === 'undetermined') void requestNotifications();
                    }}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </TabScreen>
  );
}
