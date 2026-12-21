import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { PieChart } from 'react-native-gifted-charts';
import { useAppTheme, scaleSize, scaleFont } from '../../theme/theme';
import ChartCardFrame from './ChartCardFrame';

const PieChartCard = ({ title, data, donut = true, radius, showLegend = true, cardWidth }) => {
  const { colors } = useAppTheme();
  const { width: SW } = useWindowDimensions();

  const isWide = SW >= 768;
  const padH = scaleSize(isWide ? 24 : 16);
  const usableW = cardWidth ? cardWidth - scaleSize(28) : SW - padH * 2 - scaleSize(28);
  const chartRadius = radius || Math.min(scaleSize(isWide ? 112 : 82), Math.max(scaleSize(58), (usableW - scaleSize(20)) / 2));

  const totalValue = data?.reduce((sum, d) => sum + (Number(d.value) || 0), 0) || 0;
  const total = totalValue || 1;

  const chartData = data?.map(d => ({
    ...d,
    text: d.text || (total > 0 ? Math.round((d.value / total) * 100) + '%' : '0%'),
    textColor: colors.text,
    fontWeight: '700',
    fontSize: scaleFont(isWide ? 13 : 11),
  })) || [];

  return (
    <ChartCardFrame title={title} icon="pie-chart-outline" marginHorizontal={padH} width={cardWidth}>
      <View style={[styles.chartWrap, { backgroundColor: colors.background }]}>
        <PieChart
          data={chartData}
          donut={donut}
          radius={chartRadius}
          innerRadius={donut ? Math.min(scaleSize(isWide ? 58 : 45), chartRadius * 0.58) : 0}
          innerCircleColor={colors.card}
          showText
          textColor={colors.text}
          fontWeight="700"
          fontSize={scaleFont(isWide ? 12 : 10)}
          showTextBackground
          textBackgroundColor={colors.card}
          textBackgroundRadius={scaleSize(8)}
          focusOnPress
          labelsPosition="outward"
          centerLabelComponent={donut ? () => (
            <View style={styles.centerLabel}>
              <Text style={[styles.centerValue, { color: colors.text, fontSize: scaleFont(14) }]} numberOfLines={1} adjustsFontSizeToFit>
                {Math.round(totalValue).toLocaleString('fr-FR')}
              </Text>
              <Text style={[styles.centerCaption, { color: colors.textMuted, fontSize: scaleFont(9) }]}>Total</Text>
            </View>
          ) : undefined}
        />
      </View>
      {showLegend && (
        <View style={styles.legend}>
          {data?.map((d, i) => (
            <View key={i} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: d.color || '#ccc' }]} />
              <Text style={[styles.legendText, { color: colors.textSecondary, fontSize: scaleFont(isWide ? 12 : 10) }]} numberOfLines={2}>
                {d.label || d.text} · {d.value} ({Math.round((Number(d.value) || 0) / total * 100)}%)
              </Text>
            </View>
          ))}
        </View>
      )}
    </ChartCardFrame>
  );
};

const styles = StyleSheet.create({
  chartWrap: { alignItems: 'center', borderRadius: scaleSize(12), paddingVertical: scaleSize(8), overflow: 'hidden' },
  centerLabel: { alignItems: 'center', justifyContent: 'center', maxWidth: scaleSize(64) },
  centerValue: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  centerCaption: { fontWeight: '600', marginTop: scaleSize(1) },
  legend: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start',
    marginTop: scaleSize(12), gap: scaleSize(8),
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: scaleSize(6), maxWidth: '100%', backgroundColor: 'transparent' },
  legendDot: { width: scaleSize(8), height: scaleSize(8), borderRadius: scaleSize(4) },
  legendText: { fontWeight: '600', flexShrink: 1 },
});

export default PieChartCard;
