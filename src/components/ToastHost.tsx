import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { hideToast, useToast, type ToastMessage } from '../lib/toast';
import { TAB_BAR_HEIGHT } from '../navigation/metrics';
import { useUI } from '../sheets/store';
import { useTheme } from '../theme/ThemeProvider';
import { ACCENTS, radius, space } from '../theme/tokens';
import { NATIVE_DRIVER, shadow } from './controls';
import { useInsets } from './layout';
import { Tap } from './Tap';
import { Txt } from './Txt';

/**
 * One short message, usually with Undo. It sits just above the tab bar, where
 * the thumb is; while a sheet is open it moves to the top instead, so it never
 * covers the sheet's own buttons or hides behind the keyboard.
 */
export function ToastHost() {
  const toast = useToast((s) => s.toast);
  const sheetOpen = useUI((s) => s.sheets.some((sheet) => !sheet.closing));
  const { color, scheme, accent } = useTheme();
  const insets = useInsets();
  // Keeps the last message on screen while it fades out.
  const [shown, setShown] = useState<ToastMessage | null>(toast);
  const visibility = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (toast) setShown(toast);
    Animated.timing(visibility, {
      toValue: toast ? 1 : 0,
      duration: toast ? 200 : 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start(({ finished }) => {
      if (finished && !toast) setShown(null);
    });
  }, [toast, visibility]);

  if (!shown) return null;

  // Dark on light and the reverse, so it reads as floating over the page.
  const fill = scheme === 'light' ? color.text : color.field;
  const ink = scheme === 'light' ? '#FFFFFF' : color.text;
  const drift = sheetOpen ? -10 : 10;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        { position: 'absolute', left: space.lg, right: space.lg, opacity: visibility },
        sheetOpen ? { top: insets.top + space.sm } : { bottom: insets.bottom + TAB_BAR_HEIGHT + 30 },
        { transform: [{ translateY: visibility.interpolate({ inputRange: [0, 1], outputRange: [drift, 0] }) }] },
      ]}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          {
            minHeight: 54,
            paddingLeft: space.xl,
            paddingRight: shown.action ? space.xs : space.xl,
            paddingVertical: space.sm,
            borderRadius: radius.button,
            backgroundColor: fill,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
          },
          shadow(3, scheme),
        ]}
      >
        <Txt variant="label" numberOfLines={2} style={{ flex: 1, color: ink }}>
          {shown.text}
        </Txt>
        {shown.action ? (
          <Tap
            onPress={() => {
              shown.action?.run();
              hideToast();
            }}
            haptic
            style={{ minHeight: 44, paddingHorizontal: space.lg, justifyContent: 'center' }}
          >
            <Txt variant="button" style={{ color: ACCENTS[accent].dark }}>
              {shown.action.label}
            </Txt>
          </Tap>
        ) : null}
      </View>
    </Animated.View>
  );
}
