import { useEffect, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';

import type { KeyboardMotion } from './keyboard';

/**
 * Web preview: a phone browser reports its keyboard by shrinking the visual
 * viewport. When the preview is embedded in another page that information may
 * not reach it; the browser then scrolls the focused field into view itself.
 */

const height = new Animated.Value(0);
const progress = new Animated.Value(0);
const listeners = new Set<(height: number) => void>();
let current = 0;

function measure(): number {
  const viewport = typeof window !== 'undefined' ? window.visualViewport : null;
  if (!viewport) return 0;
  const covered = window.innerHeight - viewport.height - viewport.offsetTop;
  // Small changes are the browser's own toolbars sliding, not a keyboard.
  return covered > 100 ? Math.round(covered) : 0;
}

function update(): void {
  const next = measure();
  if (next === current) return;
  current = next;
  Animated.timing(height, { toValue: -next, duration: 140, useNativeDriver: false }).start();
  Animated.timing(progress, { toValue: next > 0 ? 1 : 0, duration: 140, useNativeDriver: false }).start();
  listeners.forEach((listener) => listener(next));
}

if (typeof window !== 'undefined' && window.visualViewport) {
  window.visualViewport.addEventListener('resize', update);
  window.visualViewport.addEventListener('scroll', update);
}

export function KeyboardRoot({ children }: { children: ReactNode }): ReactNode {
  return children;
}

export function useKeyboardMotion(): KeyboardMotion {
  return { height, progress };
}

export function useKeyboardHeight(): number {
  const [value, setValue] = useState(current);
  useEffect(() => {
    listeners.add(setValue);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}

export function dismissKeyboard(): void {
  const focused = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
  focused?.blur?.();
}
