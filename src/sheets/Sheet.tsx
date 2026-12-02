import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { NATIVE_DRIVER } from '../components/controls';
import { useInsets } from '../components/layout';
import { Txt } from '../components/Txt';
import { useT } from '../i18n';
import { dismissKeyboard, useKeyboardHeight, useKeyboardMotion } from '../lib/keyboard';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { closeSheet, removeSheet, useUI, type SheetEntry } from './store';

/** The size of the area sheets live in: the window, or the phone frame in the desktop preview. */
export const SheetArea = createContext({ width: 0, height: 0 });

interface SheetProps {
  entry: SheetEntry;
  title?: string;
  children: ReactNode;
  /** Buttons pinned to the bottom of the sheet, under the scrolling part. */
  footer?: ReactNode;
  /** Put the body in a scroll view (the default). Turn off for bodies that manage their own scrolling. */
  scroll?: boolean;
  /**
   * Fill the height of the screen instead of hugging the content. A full sheet
   * does not ride up with the keyboard; its content decides what moves.
   */
  full?: boolean;
}

/**
 * The frame every sheet shares: it slides up from the bottom edge, dims what is
 * behind it, rides on top of the keyboard, and goes away on a tap outside, a
 * drag down on its handle, or the Android back gesture (see SheetHost).
 */
export function Sheet({ entry, title, children, footer, scroll = true, full = false }: SheetProps) {
  const { color } = useTheme();
  const t = useT();
  const insets = useInsets();
  const area = useContext(SheetArea);
  const keyboardHeight = useKeyboardHeight();
  const keyboard = useKeyboardMotion();

  // Another sheet has opened on top of this one (the reminder editor over a task, say).
  const covered = useUI((s) => {
    const live = s.sheets.filter((sheet) => !sheet.closing);
    return live.length > 0 && live[live.length - 1].key !== entry.key;
  });

  // The tallest this sheet has been: how far it must travel to be fully off screen.
  const [tallest, setTallest] = useState(0);
  const open = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const tuck = useRef(new Animated.Value(0)).current;
  // Always some air under the last button, even on phones with no bottom inset.
  const bottomPad = Math.max(insets.bottom, space.sm);

  // While covered, a sheet slides out of sight and hands the dimming to the one on top,
  // so there is only ever one sheet and one layer of shade on screen. It comes back as it was.
  useEffect(() => {
    Animated.timing(tuck, { toValue: covered ? 1 : 0, duration: 230, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start();
  }, [covered, tuck]);

  useEffect(() => {
    Animated.spring(open, { toValue: 1, damping: 28, stiffness: 320, mass: 0.9, useNativeDriver: NATIVE_DRIVER }).start();
  }, [open]);

  useEffect(() => {
    if (!entry.closing) return;
    dismissKeyboard();
    Animated.timing(open, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start(() =>
      removeSheet(entry.key),
    );
  }, [entry.closing, entry.key, open]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
        onPanResponderMove: (_event, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_event, g) => {
          if (g.dy > 110 || g.vy > 0.9) closeSheet(entry.key);
          else Animated.spring(drag, { toValue: 0, friction: 9, tension: 140, useNativeDriver: NATIVE_DRIVER }).start();
        },
        onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, friction: 9, tension: 140, useNativeDriver: NATIVE_DRIVER }).start(),
      }),
    [drag, entry.key],
  );

  // How far below its resting place the sheet starts and ends. Its own height once known, so short sheets
  // do not fly in from far away. It only ever grows: the animation is not rebuilt each time the height shifts.
  const travel = tallest || area.height || 800;
  const translateY = useMemo(() => {
    const slide = Animated.add(
      Animated.add(open.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] }), drag),
      tuck.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }),
    );
    if (full) return slide;
    // The keyboard covers the phone's bottom inset, so the sheet gives that padding back while it is up.
    const lift = Animated.add(keyboard.height, Animated.multiply(keyboard.progress, bottomPad));
    return Animated.add(slide, lift);
  }, [open, drag, tuck, travel, full, keyboard.height, keyboard.progress, bottomPad]);
  const shade = useMemo(() => Animated.multiply(open, tuck.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })), [open, tuck]);

  const room = Math.max(240, area.height - insets.top - space.md);
  const maxHeight = full ? room : Math.max(200, room - keyboardHeight);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.ceil(event.nativeEvent.layout.height);
    if (next > tallest) setTallest(next);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={entry.closing || covered ? 'none' : 'box-none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim, opacity: shade }]}>
        <Pressable style={{ flex: 1 }} onPress={() => closeSheet(entry.key)} accessibilityRole="button" accessibilityLabel={t.common.close} />
      </Animated.View>

      <Animated.View
        onLayout={onLayout}
        accessibilityViewIsModal={!covered}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: color.raised,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            overflow: 'hidden',
            paddingBottom: bottomPad,
            transform: [{ translateY }],
          },
          full ? { height: room } : { maxHeight },
        ]}
      >
        {/* The handle and title are the drag area: a pull down from here dismisses. */}
        <View
          {...pan.panHandlers}
          style={[{ paddingTop: 10, paddingBottom: title ? space.sm : 6, alignItems: 'center', gap: space.md }, Platform.OS === 'web' ? ({ touchAction: 'none' } as object) : null]}
        >
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: color.line }} />
          {title ? (
            <Txt variant="title" accessibilityRole="header" style={{ alignSelf: 'stretch', paddingHorizontal: space.xl }}>
              {title}
            </Txt>
          ) : null}
        </View>

        {scroll ? (
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: footer ? space.sm : space.lg }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}

        {footer ? <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md }}>{footer}</View> : null}
      </Animated.View>
    </View>
  );
}

/** A row of buttons for a sheet's footer: they share the width, the last one being the main action. */
export function SheetActions({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: space.sm }}>{children}</View>;
}
