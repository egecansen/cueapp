import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { TAP } from '../theme/tokens';
import { NATIVE_DRIVER } from './controls';
import { Icon } from './Icon';
import { Tap } from './Tap';

interface CheckProps {
  done: boolean;
  onToggle: () => void;
  /** Read by screen readers, e.g. 'Mark "Buy milk" as done'. */
  label: string;
  /** Ring colour while not done, for use on a colour card. */
  ring?: string;
}

const SIZE = 26;

/** The to-do ring. The whole 48-point square around it is the target. */
export function Check({ done, onToggle, label, ring }: CheckProps) {
  const { color } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.78, duration: 70, useNativeDriver: NATIVE_DRIVER }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 240, useNativeDriver: NATIVE_DRIVER }),
    ]).start();
  }, [done, scale]);

  return (
    <Tap
      onPress={onToggle}
      hitSlop={0}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      style={{ width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          borderWidth: 2,
          borderColor: done ? color.accent : (ring ?? color.textFaint),
          backgroundColor: done ? color.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale }],
        }}
      >
        {done ? <Icon name="check" size={15} color={color.onAccent} strokeWidth={3.2} /> : null}
      </Animated.View>
    </Tap>
  );
}
