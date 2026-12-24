import { useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { formatNumber } from '../domain/common/numbers';
import type { WeighIn } from '../domain/energy/trend';
import { t } from '../i18n';
import { fonts, spacing, useTheme } from '../theme/theme';
import { AppText } from './AppText';

const DAY_MS = 86_400_000;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
const dayMonth = (date: string) => date.split('-').reverse().slice(0, 2).join('/');

/** Daily weigh-ins as faint dots and the trend as a thin line (thin strokes only: palette rule). */
export function WeightChart({ weighIns, trend, height = 180 }: { weighIns: WeighIn[]; trend: WeighIn[]; height?: number }) {
    const { colors } = useTheme();
    const [width, setWidth] = useState(0);
    const pad = { left: 36, right: 8, top: 10, bottom: 24 };
    const values = [...weighIns, ...trend].map((w) => w.kg);
    const min = Math.floor(Math.min(...values) - 0.5);
    const max = Math.ceil(Math.max(...values) + 0.5);
    const start = time(weighIns[0].date);
    const days = Math.max(1, (time(weighIns.at(-1)!.date) - start) / DAY_MS);
    const x = (date: string) => pad.left + ((time(date) - start) / DAY_MS / days) * (width - pad.left - pad.right);
    const y = (kg: number) => pad.top + ((max - kg) / (max - min)) * (height - pad.top - pad.bottom);
    const ticks = [min, (min + max) / 2, max];
    const first = weighIns[0].date;
    const last = weighIns.at(-1)!.date;
    // A date in the middle only when there is room between the two ends.
    const middle = days >= 14 ? new Date(start + Math.round(days / 2) * DAY_MS).toISOString().slice(0, 10) : null;
    const dates = [{ date: first, anchor: 'start' as const }, ...(middle ? [{ date: middle, anchor: 'middle' as const }] : []), { date: last, anchor: 'end' as const }];

    return (
        <View style={{ gap: spacing.s }}>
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
                    {dates.map(({ date, anchor }) => (
                        <SvgText key={date} x={x(date)} y={height - 4} textAnchor={anchor} fontSize={11} fontFamily={fonts.bold} fill={colors.textSecondary}>
                            {dayMonth(date)}
                        </SvgText>
                    ))}
                </Svg>
            ) : null}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.m }}>
                <Legend label={t('progress.chartWeighIn')} mark={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primaryFill }} />
                <Legend label={t('progress.chartTrend')} mark={{ width: 16, height: 3, borderRadius: 2, backgroundColor: colors.primaryText }} />
            </View>
        </View>
    );
}

function Legend({ label, mark }: { label: string; mark: ViewStyle }) {
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <View style={mark} />
            <AppText variant="caption" secondary>
                {label}
            </AppText>
        </View>
    );
}
