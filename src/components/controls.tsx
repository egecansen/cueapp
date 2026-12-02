import type { ReactNode, Ref } from 'react';
import {
  Platform,
  Switch,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { tick } from '../lib/haptics';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import { radius, space, TAP, type Scheme, type Theme } from '../theme/tokens';
import { type } from '../theme/type';
import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { Txt } from './Txt';

/** Animations run on the native thread everywhere except the web preview, which has none. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Soft, low shadows for things that float. Dark surfaces are told apart by
 * their lightness instead, so they get none.
 */
export function shadow(level: 1 | 2 | 3, scheme: Scheme): ViewStyle {
  if (scheme === 'dark') return {};
  const value = {
    1: '0 1px 2px rgba(22, 30, 50, 0.04), 0 4px 14px rgba(22, 30, 50, 0.05)',
    2: '0 2px 6px rgba(22, 30, 50, 0.06), 0 10px 28px rgba(22, 30, 50, 0.1)',
    3: '0 4px 10px rgba(22, 30, 50, 0.08), 0 18px 44px rgba(22, 30, 50, 0.16)',
  }[level];
  return { boxShadow: value };
}

// -------------------------------------------------------------------- Button

export type ButtonKind = 'primary' | 'tinted' | 'quiet' | 'danger' | 'dangerQuiet';

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  /** A shorter button for use inside cards and rows. */
  small?: boolean;
  /** Read by screen readers when it should differ from the label. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, kind = 'primary', icon, disabled, small, accessibilityLabel, style }: ButtonProps) {
  const { color } = useTheme();
  const styles = useStyles(makeStyles);
  const fill = { primary: color.accent, tinted: color.accentSoft, quiet: color.field, danger: color.danger, dangerQuiet: color.dangerSoft }[kind];
  const ink = { primary: color.onAccent, tinted: color.accentText, quiet: color.text, danger: color.onDanger, dangerQuiet: color.danger }[kind];
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      haptic
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.button, small && styles.buttonSmall, { backgroundColor: fill }, style]}
    >
      {icon ? <Icon name={icon} size={small ? 17 : 19} color={ink} strokeWidth={2.2} /> : null}
      <Txt variant={small ? 'label' : 'button'} numberOfLines={1} style={{ color: ink, fontWeight: '600', flexShrink: 1 }}>
        {label}
      </Txt>
    </Tap>
  );
}

// ---------------------------------------------------------------- IconButton

interface IconButtonProps {
  icon: IconName;
  /** Read by screen readers. */
  label: string;
  onPress: () => void;
  kind?: 'plain' | 'field' | 'accent' | 'tinted';
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({ icon, label, onPress, kind = 'plain', size = TAP, disabled, style }: IconButtonProps) {
  const { color } = useTheme();
  const fill = { plain: 'transparent', field: color.field, accent: color.accent, tinted: color.accentSoft }[kind];
  const ink = { plain: color.textSoft, field: color.text, accent: color.onAccent, tinted: color.accentText }[kind];
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      haptic
      accessibilityLabel={label}
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: fill, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Icon name={icon} size={Math.round(size * 0.46)} color={ink} strokeWidth={2.2} />
    </Tap>
  );
}

// ---------------------------------------------------------------------- Chip

interface ChipProps {
  label: string;
  /** A second, quieter piece of text, e.g. the time a preset stands for. */
  detail?: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Shows a small × that clears the chip without triggering `onPress`. */
  onClear?: () => void;
  clearLabel?: string;
  accessibilityLabel?: string;
  /** What the chip sits on: chips on a tinted panel are drawn in the card colour so they stand out from it. */
  on?: 'card' | 'field';
}

export function Chip({ label, detail, selected, onPress, icon, onClear, clearLabel, accessibilityLabel, on = 'card' }: ChipProps) {
  const { color } = useTheme();
  const styles = useStyles(makeStyles);
  const ink = selected ? (on === 'field' ? color.onAccent : color.accentText) : color.text;
  return (
    <View style={[styles.chip, { backgroundColor: selected ? (on === 'field' ? color.accent : color.accentSoft) : on === 'field' ? color.card : color.field }]}>
      <Tap
        onPress={onPress}
        haptic
        hitSlop={4}
        accessibilityState={{ selected: !!selected }}
        accessibilityLabel={accessibilityLabel ?? (detail ? `${label}, ${detail}` : label)}
        style={[styles.chipBody, onClear ? { paddingRight: 6 } : null]}
      >
        {icon ? <Icon name={icon} size={17} color={ink} strokeWidth={2.1} /> : null}
        <Txt variant="label" numberOfLines={1} style={{ color: ink, flexShrink: 1 }}>
          {label}
        </Txt>
        {detail ? (
          <Txt variant="time" numberOfLines={1} style={{ color: selected ? ink : color.textSoft, opacity: selected ? 0.85 : 1 }}>
            {detail}
          </Txt>
        ) : null}
      </Tap>
      {onClear ? (
        <Tap onPress={onClear} haptic hitSlop={6} accessibilityLabel={clearLabel} style={styles.chipClear}>
          <Icon name="close" size={15} color={ink} strokeWidth={2.4} />
        </Tap>
      ) : null}
    </View>
  );
}

// -------------------------------------------------------------------- Toggle

interface ToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
  /** Read by screen readers. */
  label: string;
}

/** The phone's own switch, in the app's colour. */
export function Toggle({ value, onChange, label }: ToggleProps) {
  const { color } = useTheme();
  if (Platform.OS === 'web') {
    // The browser has no native switch worth showing, so the preview draws one shaped like the phone's.
    return (
      <Tap
        onPress={() => onChange(!value)}
        haptic
        hitSlop={8}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        accessibilityLabel={label}
        style={{ width: 52, height: 32, borderRadius: 16, padding: 3, backgroundColor: value ? color.accent : color.line, alignItems: value ? 'flex-end' : 'flex-start' }}
      >
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.25)' }} />
      </Tap>
    );
  }
  return (
    <Switch
      value={value}
      onValueChange={(next) => {
        tick();
        onChange(next);
      }}
      accessibilityLabel={label}
      trackColor={{ true: color.accent, false: color.field }}
      thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'}
      ios_backgroundColor={color.field}
    />
  );
}

// ----------------------------------------------------------------- Segmented

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** A row of mutually exclusive choices, all visible at once. */
export function Segmented<T extends string>({ value, options, onChange }: SegmentedProps<T>) {
  const { color, scheme } = useTheme();
  const styles = useStyles(makeStyles);
  // Five or more choices share the width of a phone: slightly smaller text keeps every label whole.
  const dense = options.length >= 5;
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Tap
            key={option.value}
            onPress={() => onChange(option.value)}
            haptic
            hitSlop={2}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={option.label}
            style={[
              styles.segment,
              selected && { backgroundColor: scheme === 'dark' ? color.raised : color.card },
              selected && shadow(1, scheme),
            ]}
          >
            <Txt
              variant="label"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[{ color: selected ? color.text : color.textSoft, fontWeight: selected ? '600' : '500' }, dense && { fontSize: 13.5, letterSpacing: -0.1 }]}
            >
              {option.label}
            </Txt>
          </Tap>
        );
      })}
    </View>
  );
}

// ------------------------------------------------------------------- Stepper

interface StepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Screen-reader names for the two buttons. */
  lessLabel: string;
  moreLabel: string;
  format?: (value: number) => string;
}

export function Stepper({ value, min, max, onChange, lessLabel, moreLabel, format = String }: StepperProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <IconButton icon="minus" label={lessLabel} kind="field" size={40} disabled={value <= min} onPress={() => onChange(Math.max(min, value - 1))} />
      <Txt variant="bodyStrong" style={{ minWidth: 44, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {format(value)}
      </Txt>
      <IconButton icon="plus" label={moreLabel} kind="field" size={40} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} />
    </View>
  );
}

// --------------------------------------------------------------------- Field

interface FieldProps extends Omit<TextInputProps, 'style'> {
  ref?: Ref<TextInputInstance>;
  icon?: IconName;
  /** Something to the right of the text, inside the field. */
  trailing?: ReactNode;
  /** Larger text, for the one thing a sheet is about. */
  large?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A rounded text field. */
export function Field({ ref, icon, trailing, large, style, multiline, ...rest }: FieldProps) {
  const { color, scheme } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={[styles.field, multiline && styles.fieldMultiline, style]}>
      {icon ? (
        <View style={multiline ? { marginTop: 16 } : null}>
          <Icon name={icon} size={19} color={color.textSoft} strokeWidth={2} />
        </View>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor={color.textFaint}
        selectionColor={color.accent}
        cursorColor={color.accent}
        keyboardAppearance={scheme}
        multiline={multiline}
        maxFontSizeMultiplier={1.4}
        // On phones a multi-line field grows with its text; the browser needs to be told how tall to start.
        {...(Platform.OS === 'web' && multiline ? { rows: 1 } : null)}
        {...rest}
        // `submitBehavior` is what phones read; the web build only knows the older prop for "keep the keyboard up".
        {...(rest.submitBehavior === 'submit' ? { blurOnSubmit: false } : null)}
        style={[
          large ? type.bodyStrong : type.body,
          large && { fontSize: 18, lineHeight: 24 },
          styles.fieldInput,
          { color: color.text },
          multiline && { paddingTop: 14, paddingBottom: 14, textAlignVertical: 'top' },
        ]}
      />
      {trailing}
    </View>
  );
}

const makeStyles = (theme: Theme) => ({
  button: {
    minHeight: 54,
    paddingHorizontal: space.md,
    borderRadius: radius.button,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.sm,
  },
  buttonSmall: { minHeight: 44, paddingHorizontal: space.lg, borderRadius: 14 },
  chip: {
    minHeight: 40,
    borderRadius: radius.pill,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    maxWidth: '100%' as const,
  },
  chipBody: {
    minHeight: 40,
    paddingHorizontal: 14,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flexShrink: 1,
  },
  chipClear: { width: 30, height: 40, alignItems: 'flex-start' as const, justifyContent: 'center' as const },
  segmented: {
    flexDirection: 'row' as const,
    backgroundColor: theme.color.field,
    borderRadius: 15,
    padding: 3,
    gap: 2,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 4,
    borderRadius: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  field: {
    minHeight: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.field,
    backgroundColor: theme.color.field,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.sm,
  },
  fieldMultiline: { alignItems: 'flex-start' as const },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    padding: 0,
    // The web preview draws its own focus ring otherwise.
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
});
