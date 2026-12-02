import { useMemo, useRef, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, View, type LayoutChangeEvent } from 'react-native';

import { thud } from '../lib/haptics';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import { NATIVE_DRIVER } from './controls';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

/** In a browser, tell it that only up-and-down panning is its business here; sideways drags belong to the row. */
const WEB_PAN_Y = Platform.OS === 'web' ? ({ touchAction: 'pan-y' } as object) : null;

export interface SwipeAction {
  label: string;
  icon: IconName;
  /** Background and foreground of the strip revealed under the row. */
  fill: string;
  ink: string;
  run: () => void;
}

interface SwipeRowProps {
  children: ReactNode;
  /** Revealed by dragging the row to the right. */
  right?: SwipeAction;
  /** Revealed by dragging the row to the left. */
  left?: SwipeAction;
  /** The colour of whatever the row sits on, so it hides the strips until dragged. Defaults to a card. */
  surface?: string;
  /** Corner radius, when the row is a card of its own. */
  radius?: number;
}

/**
 * A row that can be flicked sideways: one direction completes, the other
 * deletes. Both actions also exist as ordinary buttons (the tick, and Delete
 * in the task's sheet), so the gesture is a shortcut, never the only way.
 */
export function SwipeRow({ children, right, left, surface, radius = 0 }: SwipeRowProps) {
  const { color } = useTheme();
  const x = useRef(new Animated.Value(0)).current;
  const width = useRef(0);
  const armed = useRef<'left' | 'right' | null>(null);
  // The gesture handlers are created once; they read the latest actions from here.
  const actions = useRef({ right, left });
  actions.current = { right, left };

  const pan = useMemo(() => {
    const settle = () => Animated.spring(x, { toValue: 0, friction: 9, tension: 120, useNativeDriver: NATIVE_DRIVER }).start();
    const threshold = () => Math.min(120, Math.max(72, width.current * 0.28));

    return PanResponder.create({
      // Only a clearly sideways drag takes over, so the list still scrolls.
      onMoveShouldSetPanResponder: (_event, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.7,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        armed.current = null;
      },
      onPanResponderMove: (_event, g) => {
        const { right: toRight, left: toLeft } = actions.current;
        // A direction with nothing behind it only gives a little, like a taut spring.
        const dx = (g.dx > 0 && !toRight) || (g.dx < 0 && !toLeft) ? g.dx / 8 : g.dx;
        x.setValue(dx);
        const now = dx > threshold() ? 'right' : dx < -threshold() ? 'left' : null;
        if (now !== armed.current) {
          armed.current = now;
          if (now) thud();
        }
      },
      onPanResponderRelease: (_event, g) => {
        const { right: toRight, left: toLeft } = actions.current;
        const action = g.dx > threshold() ? toRight : g.dx < -threshold() ? toLeft : undefined;
        if (!action) return settle();
        Animated.timing(x, {
          toValue: g.dx > 0 ? width.current : -width.current,
          duration: 170,
          easing: Easing.out(Easing.quad),
          useNativeDriver: NATIVE_DRIVER,
        }).start(() => {
          action.run();
          // If the row is still here afterwards (the action was undone at once), put it back.
          requestAnimationFrame(() => x.setValue(0));
        });
      },
      onPanResponderTerminate: settle,
    });
  }, [x]);

  const onLayout = (event: LayoutChangeEvent) => {
    width.current = event.nativeEvent.layout.width;
  };

  const strip = (action: SwipeAction, side: 'left' | 'right') => (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: action.fill,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: side === 'left' ? 'flex-start' : 'flex-end',
        paddingHorizontal: space.xl,
        gap: space.sm,
        opacity: x.interpolate(side === 'left' ? { inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' } : { inputRange: [-1, 0], outputRange: [1, 0], extrapolate: 'clamp' }),
      }}
    >
      {side === 'right' ? (
        <Txt variant="label" style={{ color: action.ink, fontWeight: '600' }}>
          {action.label}
        </Txt>
      ) : null}
      <Icon name={action.icon} size={20} color={action.ink} strokeWidth={2.4} />
      {side === 'left' ? (
        <Txt variant="label" style={{ color: action.ink, fontWeight: '600' }}>
          {action.label}
        </Txt>
      ) : null}
    </Animated.View>
  );

  return (
    <View onLayout={onLayout} style={{ overflow: 'hidden', borderRadius: radius }}>
      {right ? strip(right, 'left') : null}
      {left ? strip(left, 'right') : null}
      <Animated.View {...pan.panHandlers} style={[{ backgroundColor: surface ?? color.card, transform: [{ translateX: x }] }, WEB_PAN_Y]}>
        {children}
      </Animated.View>
    </View>
  );
}
