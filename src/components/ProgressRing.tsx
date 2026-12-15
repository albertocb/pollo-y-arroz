import Svg, { Circle } from 'react-native-svg';

/** A ring drawn with thin strokes: `progress` from 0 to 1. */
export function ProgressRing({ progress, color, size = 96, stroke = 12 }: { progress: number; color: string; size?: number; stroke?: number }) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const p = Math.min(1, Math.max(0, progress));
    return (
        <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeOpacity={0.22} strokeWidth={stroke} fill="none" />
            <Circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={color}
                strokeWidth={stroke}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${c * p} ${c}`}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
        </Svg>
    );
}
