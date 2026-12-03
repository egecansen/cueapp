import { StyleSheet, View } from 'react-native';

import { shadow } from '../components/controls';
import { Icon, type IconName } from '../components/Icon';
import { useInsets } from '../components/layout';
import { Tap } from '../components/Tap';
import { Txt } from '../components/Txt';
import { useT } from '../i18n';
import { thud } from '../lib/haptics';
import { useUpdate } from '../lib/updates';
import { openSheet, setTab, useUI, type TabId } from '../sheets/store';
import { useTheme } from '../theme/ThemeProvider';
import { ADD_BUTTON, TAB_BAR_HEIGHT } from './metrics';

/** How far the add button rises above the bar. The bar's touch area is extended by the same amount. */
const RISE = 20;

const ICONS: Record<TabId, IconName> = { tasks: 'list', places: 'pin', nudges: 'bellRing', settings: 'settings' };

/**
 * Four tabs with the add button in the middle, all within a thumb's reach.
 * The button adds whatever the current tab holds: a task, a place or a nudge.
 */
export function TabBar() {
  const { color, scheme } = useTheme();
  const t = useT();
  const insets = useInsets();
  const tab = useUI((s) => s.tab);
  const update = useUpdate((s) => s.available);

  const add = () => {
    thud();
    if (tab === 'places') openSheet({ kind: 'placeEdit' });
    else if (tab === 'nudges') openSheet({ kind: 'nudge' });
    else openSheet({ kind: 'compose' });
  };
  const addLabel = tab === 'places' ? t.places.add : tab === 'nudges' ? t.nudges.add : t.tabs.add;

  const item = (id: TabId, label: string, badge?: string) => {
    const selected = tab === id;
    return (
      <Tap
        key={id}
        onPress={() => setTab(id)}
        haptic
        hitSlop={0}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={badge ? `${label}, ${badge}` : label}
        style={{ flex: 1, height: TAB_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 3 }}
      >
        <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? color.primary : 'transparent' }}>
          <Icon name={ICONS[id]} size={20} color={selected ? color.onPrimary : color.textSoft} strokeWidth={selected ? 2.3 : 2} />
          {badge ? (
            <View style={{ position: 'absolute', top: 2, right: 13, width: 9, height: 9, borderRadius: 5, backgroundColor: color.accent, borderWidth: 1.5, borderColor: selected ? color.primary : color.raised }} />
          ) : null}
        </View>
        <Txt variant="tab" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ color: selected ? color.text : color.textSoft, fontWeight: selected ? '700' : '600' }}>
          {label}
        </Txt>
      </Tap>
    );
  };

  return (
    // Taller than it looks: the transparent strip on top keeps the raised button tappable on Android.
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: RISE + TAB_BAR_HEIGHT + insets.bottom }}>
      <View
        accessibilityRole="tablist"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: RISE,
          bottom: 0,
          paddingBottom: insets.bottom,
          flexDirection: 'row',
          backgroundColor: color.raised,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: color.line,
        }}
      >
        {item('tasks', t.tabs.tasks)}
        {item('places', t.tabs.places)}
        <View style={{ width: ADD_BUTTON + 16 }} />
        {item('nudges', t.tabs.nudges)}
        {item('settings', t.tabs.settings, update ? t.settings.updateBadge : undefined)}
      </View>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' }}>
        <Tap
          onPress={add}
          hitSlop={6}
          accessibilityLabel={addLabel}
          style={[
            {
              width: ADD_BUTTON,
              height: ADD_BUTTON,
              borderRadius: ADD_BUTTON / 2,
              backgroundColor: color.primary,
              alignItems: 'center',
              justifyContent: 'center',
              // A ring in the bar's colour, so the button reads as sitting in a notch.
              borderWidth: 4,
              borderColor: color.raised,
            },
            shadow(2, scheme),
          ]}
        >
          <Icon name="plus" size={28} color={color.onPrimary} strokeWidth={2.6} />
        </Tap>
      </View>
    </View>
  );
}

/** Space the screens leave free at the bottom for the bar itself. */
export function useTabBarSpace(): number {
  const insets = useInsets();
  return TAB_BAR_HEIGHT + insets.bottom;
}
