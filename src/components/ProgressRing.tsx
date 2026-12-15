import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/theme';

/** A soft ring: `progress` from 0 to 1. */
export function ProgressRing({ progress, size = 200, stroke = 14, color }: { progress: number; size?: number; stroke?: number; color?: string }) {
    const { colors } = useTheme();
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const p = Math.min(1, Math.max(0, progress));
    return (
        <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
            <Circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={color ?? colors.primary}
                strokeWidth={stroke}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${c * p} ${c}`}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
        </Svg>
    );
}
