import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppIcon from '../../components/AppIcon';

import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

interface SettingsScreenProps {
  navigation: any;
  onLogout: () => void | Promise<void>;
}

const MENU = [
  {
    title: 'Liked profiles',
    subtitle: 'Profiles you bookmarked',
    icon: 'heart-outline' as const,
    route: 'LikedProfiles',
  },
  {
    title: 'Help and support',
    subtitle: 'Get help with Appstalker',
    icon: 'help-circle-outline' as const,
    route: 'Help',
  },
  {
    title: 'About Appstalker',
    subtitle: 'Version 1.0.0',
    icon: 'information-circle-outline' as const,
    route: 'About',
  },
];

export default function SettingsScreen({ navigation, onLogout }: SettingsScreenProps) {
  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await onLogout();
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <AppIcon name="options" size={18} color={colors.white} />
        </View>
        <Text style={styles.heroKicker}>ACCOUNT CONTROLS</Text>
        <Text style={styles.heroTitle}>Settings</Text>
        <Text style={styles.heroSubtitle}>
          Manage account access, liked profiles and support links.
        </Text>
      </View>

      <View style={styles.menuCard}>
        {MENU.map((item, index) => (
          <TouchableOpacity
            key={item.title}
            style={[styles.menuItem, index !== MENU.length - 1 && styles.menuDivider]}
            onPress={() => navigation.navigate(item.route)}
          >
            <View style={styles.menuIcon}>
              <AppIcon name={item.icon} size={18} color={colors.text} />
            </View>
            <View style={styles.menuCopy}>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
            </View>
            <AppIcon name="chevron-forward" size={18} color={colors.textSoft} />
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.logoutCard} onPress={handleLogout}>
        <AppIcon name="log-out-outline" size={18} color={colors.white} />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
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
  menuCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.md,
    ...shadows.soft,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  menuDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    marginRight: spacing.md,
  },
  menuCopy: {
    flex: 1,
  },
  menuTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  menuSubtitle: {
    marginTop: 2,
    color: colors.textSoft,
    fontSize: typography.bodySm,
  },
  logoutCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.danger,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  logoutText: {
    color: colors.white,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
