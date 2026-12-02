import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { ICONS, type IconName, type IconNode } from './icons';

export type { IconName };

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

/** One primitive of an icon. Only the shapes the generated set uses are handled. */
function Shape({ node }: { node: IconNode }) {
  const [tag, a] = node;
  switch (tag) {
    case 'path':
      return <Path d={a.d} />;
    case 'circle':
      return <Circle cx={a.cx} cy={a.cy} r={a.r} />;
    case 'line':
      return <Line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} />;
    case 'polyline':
      return <Polyline points={a.points} />;
    case 'rect':
      return <Rect x={a.x} y={a.y} width={a.width} height={a.height} rx={a.rx} ry={a.ry} />;
    default:
      return null;
  }
}

export function Icon({ name, size = 22, color, strokeWidth = 1.75 }: IconProps) {
  const theme = useTheme();
  const nodes: readonly IconNode[] = ICONS[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? theme.color.text}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      // On the web an <svg> is allowed to shrink inside a tight row; icons must keep their size.
      style={{ flexShrink: 0 }}
    >
      {nodes.map((node, index) => (
        <Shape key={index} node={node} />
      ))}
    </Svg>
  );
}
