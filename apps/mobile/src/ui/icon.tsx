import { I18nManager } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useColors } from '@/lib/theme';

/** Hairline icons drawn on a 24 grid, matching the weight of the type. */
const P: Record<string, React.ReactNode> = {
  home: <Path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />,
  search: <><Circle cx="11" cy="11" r="6.5" /><Path d="m16 16 4.5 4.5" /></>,
  bag: <><Path d="M5 8h14l1 12.5H4z" /><Path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" /></>,
  hanger: <><Path d="M12 9.5 3.2 16.4c-.8.7-.4 2.1.7 2.1h16.2c1.1 0 1.5-1.4.7-2.1z" /><Path d="M12 9.5V8.3c1.3-.3 2.2-1.2 2.2-2.4a2.2 2.2 0 0 0-4.4 0" /></>,
  user: <><Circle cx="12" cy="8" r="3.7" /><Path d="M4.5 20.5c.6-4.2 3.6-6.3 7.500-6.300s6.900 2.100 7.500 6.300" /></>,
  heart: <Path d="M12 20.200S3.800 15.300 3.800 9.400A4.400 4.400 0 0 1 12 7.200a4.400 4.400 0 0 1 8.200 2.200c0 5.900-8.200 10.800-8.200 10.800z" />,
  close: <Path d="m5.500 5.500 13 13m0-13-13 13" />,
  back: <Path d="M20 12H4.500m6-6.500L4 12l6.500 6.500" />,
  next: <Path d="m9.500 5 7 7-7 7" />,
  prev: <Path d="m14.500 5-7 7 7 7" />,
  down: <Path d="m5 9.500 7 7 7-7" />,
  up: <Path d="m5 14.500 7-7 7 7" />,
  arrow: <Path d="M4 12h15.500m-6-6.500L20 12l-6.500 6.500" />,
  external: <Path d="M7 17 17.500 6.500M9 6.500h8.500V15" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  minus: <Path d="M5 12h14" />,
  check: <Path d="m4.500 12.500 5 5 10-11" />,
  filter: <><Path d="M3.500 8H13m4 0h3.500M3.500 16H7m4 0h9.500" /><Circle cx="15" cy="8" r="2" /><Circle cx="9" cy="16" r="2" /></>,
  sort: <Path d="M7.500 4.500v15m0 0L4 16m3.500 3.500L11 16m5.500 3.500v-15m0 0L13 8m3.500-3.500L20 8" />,
  share: <Path d="M12 15V3.500m0 0L8 7.500m4-4 4 4M5.500 11.500v9h13v-9" />,
  download: <Path d="M12 4v11.500m0 0-4-4m4 4 4-4M4.500 20h15" />,
  upload: <Path d="M12 15.500V4m0 0L8 8m4-4 4 4M4.500 20h15" />,
  camera: <><Path d="M3.500 7.500h4L9 5h6l1.500 2.500h4v11.500h-17z" /><Circle cx="12" cy="13" r="3.500" /></>,
  image: <><Rect x="3.500" y="4.500" width="17" height="15" /><Path d="m3.500 16 5-5 4 4 3-3 5 5" /><Circle cx="15.500" cy="8.800" r="1.200" /></>,
  file: <><Path d="M6 3.500h8l4.500 4.500v12.500H6z" /><Path d="M14 3.500V8h4.500M9 12.500h6m-6 3.500h6" /></>,
  trash: <Path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 13h9.400l.8-13M10 10.500v6m4-6v6" />,
  edit: <Path d="m4 20 .8-4L16 4.800a1.500 1.500 0 0 1 2.100 0l1.100 1.100a1.500 1.500 0 0 1 0 2.100L8 19.200z" />,
  bell: <Path d="M6 17V10.500a6 6 0 0 1 12 0V17l1.500 1.500h-15zM10 18.500a2 2 0 0 0 4 0" />,
  box: <Path d="M4 7.500 12 3.500l8 4v9l-8 4-8-4zm0 0 8 4 8-4M12 11.500v9" />,
  truck: <><Path d="M2.500 6h11v10.500h-11zM13.500 9.500h4.500l3 3.500v3.500h-7.500" /><Circle cx="7" cy="17.500" r="1.800" /><Circle cx="17" cy="17.500" r="1.800" /></>,
  undo: <Path d="M8.500 4.500 4 9l4.500 4.500M4 9h10.500a5.500 5.500 0 0 1 0 11H8" />,
  pin: <><Path d="M12 21s-6.800-6.200-6.800-11.200a6.800 6.800 0 0 1 13.600 0C18.800 14.800 12 21 12 21z" /><Circle cx="12" cy="9.800" r="2.300" /></>,
  tag: <><Path d="M3.500 4.500h8l9 9-7.500 7.500-9.500-9.500z" /><Circle cx="8" cy="9" r="1.200" /></>,
  star: <Path d="m12 3.500 2.600 5.700 6.200.7-4.600 4.200 1.300 6.200L12 17.100l-5.500 3.200 1.300-6.200L3.200 9.900l6.200-.7z" />,
  chart: <Path d="M4 20h16M6.500 20v-7m5.500 7V5m5.500 15V9.500" />,
  store: <Path d="M4.500 10.500V20h15v-9.500M3 9l1.800-4.500h14.400L21 9c0 1.400-1 2.300-2.300 2.300S16.500 10.400 16.500 9c0 1.400-1 2.300-2.200 2.300S12 10.400 12 9c0 1.400-1 2.300-2.300 2.300S7.500 10.400 7.500 9c0 1.400-1 2.300-2.200 2.300S3 10.400 3 9zM9.500 20v-5h5v5" />,
  coin: <><Circle cx="12" cy="12" r="8.500" /><Path d="M14.800 9.200c-.5-.8-1.500-1.200-2.800-1.200-1.600 0-2.700.7-2.700 1.900 0 2.800 5.700 1.300 5.700 4.200 0 1.200-1.200 1.900-2.900 1.900-1.500 0-2.500-.5-3.100-1.400M12 6.300V8m0 8v1.700" /></>,
  settings: <><Circle cx="12" cy="12" r="3" /><Path d="M12 3.500v3m0 11v3M3.500 12h3m11 0h3M6 6l2.100 2.100m7.800 7.800L18 18M18 6l-2.100 2.100M8.100 15.900 6 18" /></>,
  users: <><Circle cx="9" cy="8.500" r="3.200" /><Path d="M2.800 19.500c.5-3.600 2.900-5.400 6.200-5.400s5.700 1.800 6.200 5.400M15.500 5.600a3.200 3.200 0 0 1 0 5.800m2.200 3c2 .7 3.200 2.400 3.500 5.100" /></>,
  grid: <Path d="M4 4h6.500v6.500H4zm9.500 0H20v6.500h-6.500zM4 13.500h6.500V20H4zm9.500 0H20V20h-6.500z" />,
  more: <><Circle cx="5" cy="12" r=".8" /><Circle cx="12" cy="12" r=".8" /><Circle cx="19" cy="12" r=".8" /></>,
  mail: <Path d="M3.500 5.500h17v13h-17zm0 .5 8.500 7 8.500-7" />,
  globe: <><Circle cx="12" cy="12" r="8.500" /><Path d="M3.500 12h17M12 3.500c5 5 5 12 0 17-5-5-5-12 0-17z" /></>,
  moon: <Path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z" />,
  logout: <Path d="M14 4H5v16h9M10 12h10.500m-4-4 4 4-4 4" />,
  calendar: <Path d="M4 5.500h16V20H4zM4 10h16M8.500 3v4m7-4v4" />,
  eye: <><Path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><Circle cx="12" cy="12" r="2.800" /></>,
  ruler: <Path d="m3.500 15.500 12-12 5 5-12 12zM7 12l2 2m1-5 2.500 2.500M13 6l2 2" />,
  cash: <><Rect x="2.500" y="6" width="19" height="12" /><Circle cx="12" cy="12" r="2.800" /><Path d="M5.500 9v6m13-6v6" /></>,
  phone: <><Rect x="6.500" y="2.500" width="11" height="19" /><Path d="M10.500 18.500h3" /></>,
  copy: <Path d="M8.500 8.500h12v12h-12zM15.500 8.500v-5h-12v12h5" />,
  offline: <Path d="M3 9.500c5.400-4.700 12.600-4.700 18 0M6.500 13.500c3.300-2.800 7.700-2.800 11 0M12 18.500h.01M4 4l16 16" />,
};
export type IconName = keyof typeof P & string;

/** These point somewhere, so they turn around in Arabic. */
const FLIP = new Set(['back', 'next', 'prev', 'arrow', 'undo', 'logout', 'external', 'truck']);

export function Icon({ name, size = 22, color, fill, stroke = 1.3 }: { name: IconName; size?: number; color?: string; fill?: boolean | string; stroke?: number }) {
  const c = useColors();
  const ink = color ?? c.ink;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={typeof fill === 'string' ? fill : fill ? ink : 'none'} stroke={ink} strokeWidth={stroke} strokeLinecap="square" strokeLinejoin="miter" style={I18nManager.isRTL && FLIP.has(name) ? { transform: [{ scaleX: -1 }] } : undefined}>
      {P[name]}
    </Svg>
  );
}
