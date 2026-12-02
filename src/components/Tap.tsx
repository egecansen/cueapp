import type { ReactNode } from 'react';
import { Platform, Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { tick } from '../lib/haptics';

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Play a light haptic tick on press. */
  haptic?: boolean;
}

/**
 * Web preview only: a pressed button would otherwise take focus from the text field being typed in,
 * and a phone browser then closes its keyboard. On phones the app keeps the keyboard up through
 * presses inside a sheet, so the preview does the same.
 */
const KEEP_FOCUS = Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : null;

/** The one pressable in the app: consistent press feedback, hit area and disabled look. */
export function Tap({ style, children, onPress, haptic, disabled, hitSlop = 8, accessibilityState, ...rest }: TapProps) {
  const handlePress = (event: GestureResponderEvent) => {
    if (haptic) tick();
    onPress?.(event);
  };
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={hitSlop}
      {...KEEP_FOCUS}
      accessibilityState={accessibilityState}
      // The same state as ARIA attributes: phones read either, but the web build only reads these,
      // so without them a screen reader in the preview cannot tell which tab or chip is chosen.
      aria-selected={accessibilityState?.selected}
      aria-checked={accessibilityState?.checked}
      {...rest}
      disabled={disabled}
      onPress={handlePress}
      style={({ pressed }) => [style, pressed && { opacity: 0.55 }, disabled && { opacity: 0.38 }]}
    >
      {children}
    </Pressable>
  );
}
