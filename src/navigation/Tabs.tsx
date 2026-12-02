import { useEffect, useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';

import { NudgesScreen } from '../screens/NudgesScreen';
import { PlacesScreen } from '../screens/PlacesScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { TasksScreen } from '../screens/TasksScreen';
import { closeAllSheets, openSheet, setTab, useUI, type TabId } from '../sheets/store';
import { clearIntent, useIntent } from './intents';
import { TabBar, useTabBarSpace } from './TabBar';

const SCREENS: Record<TabId, ComponentType> = {
  tasks: TasksScreen,
  places: PlacesScreen,
  nudges: NudgesScreen,
  settings: SettingsScreen,
};
const ORDER: TabId[] = ['tasks', 'places', 'nudges', 'settings'];

/**
 * The whole of the app's navigation: four tabs. A tab is built the first time
 * it is opened and then kept, so coming back to it finds it as it was left.
 */
export function Tabs() {
  const tab = useUI((s) => s.tab);
  const intent = useIntent((s) => s.intent);
  const space = useTabBarSpace();
  const [visited, setVisited] = useState<TabId[]>([tab]);

  useEffect(() => {
    setVisited((current) => (current.includes(tab) ? current : [...current, tab]));
  }, [tab]);

  // A tapped notification says where it wants to go.
  useEffect(() => {
    if (!intent) return;
    closeAllSheets();
    if (intent.type === 'openTask') {
      setTab('tasks');
      openSheet({ kind: 'task', taskId: intent.taskId });
    } else if (intent.type === 'openPlace') {
      setTab('places');
      openSheet({ kind: 'place', placeId: intent.placeId });
    } else if (intent.type === 'openKind') {
      setTab('places');
      openSheet({ kind: 'placeKind', placeKind: intent.placeKind });
    } else {
      setTab('tasks');
      openSheet({ kind: 'compose' });
    }
    clearIntent();
  }, [intent]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, marginBottom: space }}>
        {ORDER.filter((id) => visited.includes(id) || id === tab).map((id) => {
          const Screen = SCREENS[id];
          const active = id === tab;
          return (
            <View
              key={id}
              style={[StyleSheet.absoluteFill, active ? null : { display: 'none' }]}
              accessibilityElementsHidden={!active}
              importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
            >
              <Screen />
            </View>
          );
        })}
      </View>
      <TabBar />
    </View>
  );
}
