import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { formatNumber } from '../domain/common/numbers';
import type { WeighIn } from '../domain/energy/trend';
import { fonts, useTheme } from '../theme/theme';

const DAY_MS = 86_400_000;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Daily weigh-ins as faint dots and the trend as a thin line (thin strokes only: palette rule). */
export function WeightChart({ weighIns, trend, height = 180 }: { weighIns: WeighIn[]; trend: WeighIn[]; height?: number }) {
    const { colors } = useTheme();
    const [width, setWidth] = useState(0);
    const pad = { left: 36, right: 8, top: 10, bottom: 10 };
    const values = [...weighIns, ...trend].map((w) => w.kg);
    const min = Math.floor(Math.min(...values) - 0.5);
    const max = Math.ceil(Math.max(...values) + 0.5);
    const start = time(weighIns[0].date);
    const days = Math.max(1, (time(weighIns.at(-1)!.date) - start) / DAY_MS);
    const x = (date: string) => pad.left + ((time(date) - start) / DAY_MS / days) * (width - pad.left - pad.right);
    const y = (kg: number) => pad.top + ((max - kg) / (max - min)) * (height - pad.top - pad.bottom);
    const ticks = [min, (min + max) / 2, max];

    return (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }} accessibilityRole="image">
            {width > 0 ? (
                <Svg width={width} height={height}>
                    {ticks.map((kg) => (
                        <Line key={kg} x1={pad.left} x2={width - pad.right} y1={y(kg)} y2={y(kg)} stroke={colors.line} strokeWidth={1} />
                    ))}
                    {ticks.map((kg) => (
                        <SvgText key={`t${kg}`} x={0} y={y(kg) + 4} fontSize={11} fontFamily={fonts.bold} fill={colors.textSecondary}>
                            {formatNumber(kg, kg % 1 ? 1 : 0)}
                        </SvgText>
                    ))}
                    {weighIns.map((w) => (
                        <Circle key={w.date} cx={x(w.date)} cy={y(w.kg)} r={3} fill={colors.primaryFill} />
                    ))}
                    <Polyline points={trend.map((w) => `${x(w.date)},${y(w.kg)}`).join(' ')} fill="none" stroke={colors.primaryText} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                </Svg>
            ) : null}
        </View>
    );
}
