import { Text, type TextProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import type { Palette } from '../theme/tokens';
import { type, type TypeVariant } from '../theme/type';

export interface TxtProps extends TextProps {
  variant?: TypeVariant;
  color?: keyof Palette;
}

/** All text goes through here, so the type scale and theme colours stay consistent. */
export function Txt({ variant = 'body', color = 'text', style, ...rest }: TxtProps) {
  const theme = useTheme();
  return <Text maxFontSizeMultiplier={1.4} {...rest} style={[type[variant], { color: theme.color[color] }, style]} />;
}
