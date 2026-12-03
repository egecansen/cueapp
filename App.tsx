import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { shadow } from './src/components/controls';
import { ToastHost } from './src/components/ToastHost';
import { useT } from './src/i18n';
import { KeyboardRoot } from './src/lib/keyboard';
import { refreshPermissions } from './src/lib/permissions';
import { startAutoSync, syncNow } from './src/lib/sync';
import { checkForUpdate } from './src/lib/updates';
import { Tabs } from './src/navigation/Tabs';
import { SheetHost } from './src/sheets/SheetHost';
import { useStore, whenHydrated } from './src/store/store';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';

// Hold the splash screen until saved data is in, so nothing flashes.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [hydrated, setHydrated] = useState(() => useStore.persist.hasHydrated());

  useEffect(() => {
    void whenHydrated().then(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);

  // Keep the OS in step with the data: on launch, on every change, and whenever
  // the app comes back (permissions, the phone's language or its clock style
  // may have changed in system settings meanwhile).
  useEffect(() => {
    if (!hydrated) return;
    const refresh = () => {
      void refreshPermissions().then(syncNow);
      void checkForUpdate();
    };
    startAutoSync();
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [hydrated]);

  if (!hydrated) return null;

  return (
    <SafeAreaProvider>
      <KeyboardRoot>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </KeyboardRoot>
    </SafeAreaProvider>
  );
}

function Shell() {
  const { color, scheme } = useTheme();
  const t = useT();

  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.lang = t.lang;
  }, [t.lang]);

  return (
    <Frame>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <Tabs />
        <SheetHost />
        <ToastHost />
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      </View>
    </Frame>
  );
}

/** On a wide browser window the preview sits in a phone-sized frame; everywhere else it fills the screen. */
function Frame({ children }: { children: ReactNode }) {
  const { color, scheme } = useTheme();
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 520) return <>{children}</>;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.field }}>
      <View
        style={[
          { width: 390, height: Math.min(844, height - 40), borderRadius: 44, overflow: 'hidden', borderWidth: 1, borderColor: color.line, backgroundColor: color.bg },
          shadow(3, scheme),
        ]}
      >
        {children}
      </View>
    </View>
  );
}
