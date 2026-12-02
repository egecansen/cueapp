import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

import { useStyles, useTheme } from '../theme/ThemeProvider';
import { radius, space, type Theme } from '../theme/tokens';
import { Button, shadow } from './controls';
import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { Txt } from './Txt';

/** Safe-area insets. The web preview has none, so it gets a little air at the top instead. */
export function useInsets(): EdgeInsets {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'web' ? { ...insets, top: Math.max(insets.top, 10) } : insets;
}

// ---------------------------------------------------------------- TabScreen

interface TabScreenProps {
  title?: string;
  /** Replaces the standard title block (the To do tab draws its own). */
  header?: ReactNode;
  /** A quiet line above the title, e.g. today's date. */
  above?: string;
  /** One sentence under the title. */
  below?: string;
  children: ReactNode;
}

/**
 * One of the four tabs. The tall title is deliberate: it pushes the first rows
 * down the screen, towards the hand, and nothing in it needs to be tapped.
 */
export function TabScreen({ title, header, above, below, children }: TabScreenProps) {
  const { color } = useTheme();
  const insets = useInsets();
  const styles = useStyles(makeStyles);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: color.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + space.xl,
        paddingHorizontal: space.lg,
        // Enough room at the end that the last row can be scrolled clear of the add button
        // and of the "Undo" message that appears just above the tab bar.
        paddingBottom: 104,
        gap: space.xl,
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {header ?? (
      <View style={styles.header}>
        {above ? (
          <Txt variant="secondary" color="textSoft">
            {above}
          </Txt>
        ) : null}
        <Txt variant="display" accessibilityRole="header">
          {title}
        </Txt>
        {below ? (
          <Txt variant="body" color="textSoft" style={{ marginTop: 6 }}>
            {below}
          </Txt>
        ) : null}
      </View>
      )}
      {children}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ Section

interface SectionProps {
  title?: string;
  /** A small control at the right of the heading. */
  action?: ReactNode;
  /** A sentence under the card. */
  note?: string;
  children: ReactNode;
}

/** A heading with a card of rows under it. */
export function Section({ title, action, note, children }: SectionProps) {
  const styles = useStyles(makeStyles);
  return (
    <View style={{ gap: space.sm }}>
      {title || action ? (
        <View style={styles.sectionHead}>
          {title ? (
            <Txt variant="heading" color="textSoft" accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </Txt>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {action}
        </View>
      ) : null}
      <Card>{children}</Card>
      {note ? (
        <Txt variant="secondary" color="textSoft" style={{ paddingHorizontal: 6 }}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { scheme } = useTheme();
  const styles = useStyles(makeStyles);
  return <View style={[styles.card, shadow(1, scheme), style]}>{children}</View>;
}

/** The hairline between two rows of a card, inset to line up with the row's text. */
export function Divider({ inset = space.lg }: { inset?: number }) {
  const { color } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, marginLeft: inset, backgroundColor: color.line }} />;
}

// ---------------------------------------------------------------------- Row

interface RowProps {
  icon?: IconName;
  title: string;
  subtitle?: string;
  /** Text at the right edge. */
  value?: string;
  /** A control at the right edge (a switch, a picker). */
  right?: ReactNode;
  onPress?: () => void;
  /** Shows a chevron: the row opens something. */
  chevron?: boolean;
  danger?: boolean;
  accessibilityLabel?: string;
  /** Draws the hairline under the row. Off for the last row of a card. */
  divider?: boolean;
}

export function Row({ icon, title, subtitle, value, right, onPress, chevron, danger, accessibilityLabel, divider = true }: RowProps) {
  const { color } = useTheme();
  const styles = useStyles(makeStyles);
  const body = (
    <>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: danger ? color.dangerSoft : color.accentSoft }]}>
          <Icon name={icon} size={19} color={danger ? color.danger : color.accentText} strokeWidth={2} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Txt variant="body" color={danger ? 'danger' : 'text'}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="secondary" color="textSoft">
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt variant="label" color="textSoft" numberOfLines={1} style={{ flexShrink: 0, maxWidth: '50%' }}>
          {value}
        </Txt>
      ) : null}
      {right}
      {chevron ? <Icon name="forward" size={18} color={color.textFaint} strokeWidth={2.2} /> : null}
    </>
  );
  return (
    <View>
      {onPress ? (
        <Tap onPress={onPress} hitSlop={0} haptic accessibilityLabel={accessibilityLabel ?? (value ? `${title}, ${value}` : title)} style={styles.row}>
          {body}
        </Tap>
      ) : (
        <View style={styles.row}>{body}</View>
      )}
      {divider ? <Divider inset={icon ? space.lg + 36 + space.md : space.lg} /> : null}
    </View>
  );
}

// ------------------------------------------------------------------- Banner

interface BannerProps {
  tone?: 'warn' | 'accent';
  icon: IconName;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}

/** Something the user should know about, with the one thing that fixes it. */
export function Banner({ tone = 'warn', icon, title, body, action }: BannerProps) {
  const { color } = useTheme();
  const styles = useStyles(makeStyles);
  const fill = tone === 'warn' ? color.warnSoft : color.card;
  const ink = tone === 'warn' ? color.warn : color.textSoft;
  return (
    <View style={[styles.banner, { backgroundColor: fill }]} accessibilityRole="alert">
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Icon name={icon} size={20} color={ink} strokeWidth={2.1} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong">{title}</Txt>
          <Txt variant="secondary" color="textSoft">
            {body}
          </Txt>
        </View>
      </View>
      {action ? (
        <Button
          small
          kind="quiet"
          label={action.label}
          onPress={action.onPress}
          style={{ alignSelf: 'flex-start', marginLeft: 20 + space.md, backgroundColor: color.card }}
        />
      ) : null}
    </View>
  );
}

// --------------------------------------------------------------- EmptyState

/**
 * The app's mark, as on its icon: a to-do ring with a cue attached at the top
 * right. `surface` is the colour it sits on, used to cut the ring around the dot.
 */
export function CueMark({ size = 60, surface }: { size?: number; surface?: string }) {
  const { color } = useTheme();
  const ring = size * 0.8;
  const dot = size * 0.34;
  const gap = size * 0.07;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderWidth: Math.max(3, size / 11),
          borderColor: color.primary,
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: dot + gap * 2,
          height: dot + gap * 2,
          borderRadius: dot / 2 + gap,
          borderWidth: gap,
          borderColor: surface ?? color.card,
          backgroundColor: color.accent,
        }}
      />
    </View>
  );
}

interface EmptyStateProps {
  title: string;
  body: string;
  action?: { label: string; icon?: IconName; onPress: () => void };
}

export function EmptyState({ title, body, action }: EmptyStateProps) {
  const styles = useStyles(makeStyles);
  return (
    <Card style={styles.empty}>
      <CueMark />
      <View style={{ gap: 6, alignItems: 'center' }}>
        <Txt variant="title" style={{ textAlign: 'center' }}>
          {title}
        </Txt>
        <Txt variant="body" color="textSoft" style={{ textAlign: 'center', maxWidth: 300 }}>
          {body}
        </Txt>
      </View>
      {action ? <Button kind="tinted" label={action.label} icon={action.icon} onPress={action.onPress} style={{ alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}

const makeStyles = (theme: Theme) => ({
  header: { paddingHorizontal: 6, paddingTop: space.sm, gap: 2 },
  sectionHead: {
    minHeight: 28,
    paddingHorizontal: 6,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.sm,
  },
  card: { backgroundColor: theme.color.card, borderRadius: radius.card, overflow: 'hidden' as const },
  row: {
    minHeight: 58,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.md,
  },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const },
  banner: { borderRadius: radius.card, padding: space.lg, gap: space.md },
  empty: { paddingHorizontal: space.xl, paddingVertical: space.xxl, alignItems: 'center' as const, gap: space.xl },
});
