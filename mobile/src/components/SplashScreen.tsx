import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, layout, radius, shadows, spacing, typography } from '../theme/tokens';

export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.stage}>
        <View style={styles.logoShell}>
          <View style={styles.logoGrid}>
            <View style={styles.gridRow}>
              <View style={styles.gridDot} />
              <View style={styles.gridDot} />
            </View>
            <View style={[styles.gridRow, styles.gridRowLast]}>
              <View style={styles.gridDot} />
              <View style={styles.gridDot} />
            </View>
          </View>
        </View>
        <Text style={styles.kicker}>APP DISCOVERY NETWORK</Text>
        <Text style={styles.title}>Appstalker</Text>
        <Text style={styles.subtitle}>Discover what people actually keep on their phones.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    paddingHorizontal: layout.screenPadding,
  },
  stage: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    ...shadows.card,
  },
  logoShell: {
    width: 124,
    height: 124,
    borderRadius: 36,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
    ...shadows.primary,
  },
  logoGrid: {
    width: 70,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 70,
    marginBottom: 14,
  },
  gridRowLast: {
    marginBottom: 0,
  },
  gridDot: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: colors.white,
  },
  kicker: {
    fontSize: typography.caption,
    letterSpacing: 1.5,
    color: colors.textSoft,
    fontWeight: '700',
  },
  title: {
    fontSize: typography.display,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
});
