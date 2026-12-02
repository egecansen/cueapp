import { createElement, type ChangeEvent } from 'react';
import { View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import type { DateTimeFieldProps } from './DateTimeField';

const pad = (n: number) => String(n).padStart(2, '0');

/** Web preview: the browser's own date and time inputs stand in for the native pickers. */
export function DateTimeField({ mode, value, onChange, minimumDate, label }: DateTimeFieldProps) {
  const { color, scheme } = useTheme();

  const text =
    mode === 'time'
      ? `${pad(value.getHours())}:${pad(value.getMinutes())}`
      : `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    if (!raw) return;
    const next = new Date(value);
    if (mode === 'time') {
      const [h, m] = raw.split(':').map(Number);
      next.setHours(h, m, 0, 0);
    } else {
      const [y, mo, d] = raw.split('-').map(Number);
      next.setFullYear(y, mo - 1, d);
    }
    if (!Number.isNaN(next.getTime())) onChange(next);
  };

  return (
    <View>
      {createElement('input', {
        type: mode,
        value: text,
        min: mode === 'date' && minimumDate ? `${minimumDate.getFullYear()}-${pad(minimumDate.getMonth() + 1)}-${pad(minimumDate.getDate())}` : undefined,
        onChange: handleChange,
        'aria-label': label,
        style: {
          height: 44,
          padding: '0 14px',
          border: 'none',
          borderRadius: 22,
          backgroundColor: color.accentSoft,
          color: color.accentText,
          colorScheme: scheme,
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          fontSize: 15,
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          outlineColor: color.accent,
        },
      })}
    </View>
  );
}
