import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppIcon from '../../components/AppIcon';

import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

const FAQ = [
  {
    question: 'How do I share my apps?',
    answer:
      'Go to Manage Apps on your profile and toggle which apps are visible. We only share what you approve.',
  },
  {
    question: 'Can I hide specific apps?',
    answer:
      'Yes. Any app can be hidden at any time, and hidden apps disappear from followers immediately.',
  },
  {
    question: 'Who can see my apps?',
    answer:
      'Only followers you approve can see your visible apps. You can remove followers anytime from your profile.',
  },
];

export default function HelpScreen() {
  const openEmail = () => {
    Linking.openURL('mailto:support@appstalker.com?subject=Help Request');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <AppIcon name="help-buoy-outline" size={18} color={colors.white} />
        </View>
        <Text style={styles.heroKicker}>SUPPORT DESK</Text>
        <Text style={styles.heroTitle}>Help & Support</Text>
        <Text style={styles.heroSubtitle}>
          Quick answers for privacy, sharing and account control.
        </Text>
      </View>

      {FAQ.map((item) => (
        <View key={item.question} style={styles.card}>
          <Text style={styles.cardTitle}>{item.question}</Text>
          <Text style={styles.cardBody}>{item.answer}</Text>
        </View>
      ))}

      <View style={styles.supportCard}>
        <Text style={styles.supportKicker}>NEED A HUMAN</Text>
        <Text style={styles.supportTitle}>Still blocked?</Text>
        <Text style={styles.supportBody}>
          Reach the support inbox and expect a reply within 24 hours.
        </Text>

        <TouchableOpacity style={styles.supportButton} onPress={openEmail}>
          <AppIcon name="mail-outline" size={18} color={colors.white} />
          <Text style={styles.supportButtonText}>Email support</Text>
        </TouchableOpacity>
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
  heroSubtitle: {
    marginTop: spacing.xs,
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
  cardTitle: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
  },
  cardBody: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  supportCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.surfaceStrong,
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  supportKicker: {
    color: colors.textSoft,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  supportTitle: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.h2,
    fontWeight: '700',
  },
  supportBody: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  supportButton: {
    marginTop: spacing.lg,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    ...shadows.primary,
  },
  supportButtonText: {
    color: colors.white,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
