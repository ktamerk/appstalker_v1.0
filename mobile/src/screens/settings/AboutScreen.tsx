import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import AppIcon from '../../components/AppIcon';

import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

const HIGHLIGHTS = [
  'Curate a visible app stack and keep the rest private.',
  'Follow people based on app behavior, not just bios.',
  'Discover installs, changes and collections across your network.',
  'Control visibility app by app from a single screen.',
];

export default function AboutScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <AppIcon name="sparkles-outline" size={18} color={colors.white} />
        </View>
        <Text style={styles.heroKicker}>PRODUCT STORY</Text>
        <Text style={styles.heroTitle}>Appstalker</Text>
        <Text style={styles.heroMeta}>Version 1.0.0</Text>
        <Text style={styles.heroSubtitle}>
          A privacy-first social layer for the tools people actually use.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>What it is</Text>
        <Text style={styles.body}>
          Appstalker lets people share a curated public app graph, follow one another and discover
          useful software through real behavior instead of store charts.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Why it matters</Text>
        {HIGHLIGHTS.map((item) => (
          <View key={item} style={styles.bulletRow}>
            <View style={styles.bulletDot} />
            <Text style={styles.bulletText}>{item}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Built with</Text>
        <Text style={styles.body}>React Native, Expo, Node.js, PostgreSQL and Drizzle ORM.</Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>© 2026 Appstalker</Text>
        <Text style={styles.footerText}>Privacy-first social discovery</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.card,
  },
  heroBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  heroKicker: {
    marginTop: spacing.md,
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  heroTitle: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.h1,
    fontWeight: '700',
  },
  heroMeta: {
    marginTop: spacing.xs,
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  heroSubtitle: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  card: {
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadows.soft,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  body: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  bulletDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    marginTop: 7,
    backgroundColor: colors.accent,
  },
  bulletText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  footer: {
    marginTop: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  footerText: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
});
