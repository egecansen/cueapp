import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, View } from 'react-native';

import { useFmt, useT } from '../i18n';
import { formatDate, formatTime } from '../lib/schedule';
import { useTheme } from '../theme/ThemeProvider';
import { radius } from '../theme/tokens';
import { Icon } from './Icon';
import { Tap } from './Tap';
import { Txt } from './Txt';

export interface DateTimeFieldProps {
  mode: 'date' | 'time';
  value: Date;
  onChange: (value: Date) => void;
  minimumDate?: Date;
  /** Read by screen readers. */
  label: string;
}

/**
 * A date or time the user can change, using each platform's own picker:
 * the compact control on iOS, the system dialog on Android.
 */
export function DateTimeField({ mode, value, onChange, minimumDate, label }: DateTimeFieldProps) {
  const { color, scheme } = useTheme();
  const t = useT();
  const fmt = useFmt();

  if (Platform.OS === 'ios') {
    return (
      <View accessibilityLabel={label}>
        <DateTimePicker
          value={value}
          mode={mode}
          display="compact"
          themeVariant={scheme}
          accentColor={color.accent}
          // Follow the language chosen in the app, which may differ from the phone's.
          locale={t.lang === 'tr' ? 'tr-TR' : undefined}
          minimumDate={minimumDate}
          onValueChange={(_event, next) => onChange(next)}
        />
      </View>
    );
  }

  const open = () =>
    DateTimePickerAndroid.open({
      value,
      mode,
      is24Hour: fmt.use24h,
      minimumDate,
      onValueChange: (_event, next) => onChange(next),
    });

  return (
    <Tap
      onPress={open}
      haptic
      accessibilityLabel={label}
      style={{
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: radius.pill,
        backgroundColor: color.accentSoft,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <Icon name={mode === 'time' ? 'clock' : 'calendar'} size={16} color={color.accentText} strokeWidth={2.2} />
      <Txt variant="label" style={{ color: color.accentText, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
        {mode === 'time' ? formatTime(value.getHours(), value.getMinutes(), fmt) : formatDate(value.getTime(), fmt)}
      </Txt>
    </Tap>
  );
}
