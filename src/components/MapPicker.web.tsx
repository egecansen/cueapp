import { useImperativeHandle } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useT } from '../i18n';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import { mix, space, type Theme } from '../theme/tokens';
import type { MapPickerProps } from './MapPicker';
import { Txt } from './Txt';

/**
 * Web preview: a drawn stand-in for the live map, so the sheet keeps its shape.
 * The circle still follows the chosen radius.
 */
export function MapPicker({ ref, radius }: MapPickerProps) {
  const { color, scheme } = useTheme();
  const t = useT();
  const styles = useStyles(makeStyles);

  useImperativeHandle(ref, () => ({ flyTo: () => {} }));

  const dark = scheme === 'dark';
  const land = color.field;
  const road = dark ? mix(color.field, '#FFFFFF', 0.1) : '#FFFFFF';
  const block = dark ? mix(color.field, '#000000', 0.25) : mix(color.field, '#000000', 0.06);
  const water = dark ? mix(color.field, '#3B6FB5', 0.25) : mix(color.field, '#7FAEE6', 0.4);
  // 100 m to 1 km mapped onto a circle that stays readable in the frame.
  const r = 34 + Math.min(1, Math.max(0, (Math.log(radius) - Math.log(100)) / (Math.log(1000) - Math.log(100)))) * 62;

  return (
    <View style={styles.frame}>
      <Svg width="100%" height="100%" viewBox="0 0 360 300" preserveAspectRatio="xMidYMid slice">
        <Rect x={0} y={0} width={360} height={300} fill={land} />
        <Path d="M-10 244 C 60 220, 120 266, 190 244 S 320 220, 370 252 L 370 310 L -10 310 Z" fill={water} />
        {[
          [24, 22, 86, 52],
          [132, 14, 70, 60],
          [226, 26, 110, 44],
          [18, 98, 64, 70],
          [104, 100, 92, 62],
          [222, 96, 58, 74],
          [300, 92, 52, 58],
          [30, 196, 70, 30],
          [228, 198, 96, 28],
        ].map(([x, y, w, h], i) => (
          <Rect key={i} x={x} y={y} width={w} height={h} rx={8} fill={block} />
        ))}
        <Path d="M-10 84 L 370 84" stroke={road} strokeWidth={10} />
        <Path d="M-10 182 L 370 176" stroke={road} strokeWidth={8} />
        <Path d="M118 -10 L 96 310" stroke={road} strokeWidth={8} />
        <Path d="M210 -10 L 210 310" stroke={road} strokeWidth={10} />
        <Path d="M290 -10 L 300 310" stroke={road} strokeWidth={6} />
        <Circle cx={180} cy={130} r={r} fill={color.accent} fillOpacity={0.18} stroke={color.accent} strokeWidth={2} />
        <Circle cx={180} cy={130} r={9} fill={color.accent} stroke="#FFFFFF" strokeWidth={3} />
      </Svg>
      <View style={styles.note}>
        <Txt variant="caption" color="textSoft" style={{ textAlign: 'center' }}>
          {t.place.sampleMap}
        </Txt>
      </View>
    </View>
  );
}

const makeStyles = (theme: Theme) => ({
  frame: { flex: 1, overflow: 'hidden' as const, backgroundColor: theme.color.field },
  note: {
    position: 'absolute' as const,
    left: space.md,
    // Clear of the "use my location" button drawn over the map's corner.
    right: 76,
    top: space.md,
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: 14,
    backgroundColor: theme.color.card,
    alignItems: 'center' as const,
  },
});
