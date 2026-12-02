import { useEffect, useState } from 'react';
import type { Animated } from 'react-native';
import { KeyboardController, KeyboardEvents, KeyboardProvider, useKeyboardAnimation } from 'react-native-keyboard-controller';

/**
 * Where the on-screen keyboard is, so bottom sheets can ride on top of it.
 *
 * Both phones draw the app edge to edge now, which means the window no longer
 * shrinks when the keyboard opens: the app has to move its own content. This
 * uses react-native-keyboard-controller, which reports the keyboard's position
 * frame by frame on the native thread, so a sheet moves with the keyboard
 * instead of jumping after it.
 */

/** Wrap the app in this once. */
export const KeyboardRoot = KeyboardProvider;

export interface KeyboardMotion {
  /** 0 while closed, down to minus the keyboard's height when open. Use it as a translateY. */
  height: Animated.AnimatedNode;
  /** 0 while closed, 1 when open. */
  progress: Animated.Value;
}

export function useKeyboardMotion(): KeyboardMotion {
  return useKeyboardAnimation();
}

/**
 * The keyboard's height as plain state (0 while closed), for layouts that have
 * to change shape rather than just move. Set as the keyboard starts to open.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = KeyboardEvents.addListener('keyboardWillShow', (event) => setHeight(event.height));
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

export function dismissKeyboard(): void {
  void KeyboardController.dismiss();
}
