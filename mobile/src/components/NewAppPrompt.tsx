import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, FlatList, Image } from 'react-native';
import { getImageSource } from '../utils/iconHelpers';
import { colors, radius, shadows, spacing, typography } from '../theme/tokens';

interface NewApp {
  packageName: string;
  appName: string;
  appIcon?: string;
  platform: string;
}

interface NewAppPromptProps {
  visible: boolean;
  apps: NewApp[];
  onConfirm: (selectedApps: string[]) => void;
  onDismiss: () => void;
}

export default function NewAppPrompt({ visible, apps, onConfirm, onDismiss }: NewAppPromptProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (visible) {
      setSelected(new Set());
    }
  }, [visible, apps]);

  const toggleApp = (packageName: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(packageName)) {
        next.delete(packageName);
      } else {
        next.add(packageName);
      }
      return next;
    });
  };

  if (!visible || apps.length === 0) {
    return null;
  }

  const handleConfirm = () => {
    onConfirm(Array.from(selected));
    setSelected(new Set());
  };

  const handleDismiss = () => {
    setSelected(new Set());
    onDismiss();
  };

  const renderApp = ({ item }: { item: NewApp }) => {
    const isSelected = selected.has(item.packageName);

    return (
      <TouchableOpacity style={styles.appItem} onPress={() => toggleApp(item.packageName)}>
        <View style={styles.appInfo}>
          {getImageSource(item.appIcon) ? (
            <Image source={{ uri: getImageSource(item.appIcon)! }} style={styles.appIcon} />
          ) : (
            <View style={styles.appIconFallback}>
              <Text style={styles.appIconInitial}>{item.appName[0]}</Text>
            </View>
          )}
          <View>
            <Text style={styles.appName}>{item.appName}</Text>
            <Text style={styles.appMeta}>Tap to toggle visibility</Text>
          </View>
        </View>
        <View style={[styles.togglePill, isSelected ? styles.toggleActive : styles.toggleInactive]}>
          <Text style={isSelected ? styles.toggleActiveText : styles.toggleInactiveText}>
            {isSelected ? 'Visible' : 'Hidden'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleDismiss}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.kicker}>PRIVACY CHECK</Text>
          <Text style={styles.title}>New apps detected</Text>
          <Text style={styles.subtitle}>
            Everything starts hidden. Turn on only what belongs on your public profile.
          </Text>

          <FlatList
            data={apps}
            renderItem={renderApp}
            keyExtractor={(item) => item.packageName}
            style={{ maxHeight: 360 }}
            contentContainerStyle={{ paddingVertical: 8 }}
          />

          <View style={styles.buttonRow}>
            <TouchableOpacity style={[styles.button, styles.buttonSecondary]} onPress={handleDismiss}>
              <Text style={styles.buttonSecondaryText}>Not now</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.buttonPrimary]} onPress={handleConfirm}>
              <Text style={styles.buttonPrimaryText}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    ...shadows.card,
  },
  kicker: {
    fontSize: typography.caption,
    color: colors.textSoft,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  title: {
    fontSize: typography.h2,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.xs,
  },
  subtitle: {
    fontSize: typography.bodySm,
    color: colors.textMuted,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    lineHeight: 20,
  },
  appItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  appInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  appIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
  },
  appIconFallback: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  appIconInitial: {
    fontWeight: '700',
    color: colors.text,
  },
  appName: {
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  appMeta: {
    fontSize: typography.caption,
    color: colors.textSoft,
  },
  togglePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  toggleActive: {
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  toggleInactive: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.backgroundElevated,
  },
  toggleActiveText: {
    color: colors.primary,
    fontWeight: '700',
  },
  toggleInactiveText: {
    color: colors.textSoft,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  button: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonPrimary: {
    backgroundColor: colors.text,
  },
  buttonSecondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.backgroundElevated,
  },
  buttonPrimaryText: {
    color: colors.white,
    fontWeight: '700',
  },
  buttonSecondaryText: {
    color: colors.text,
    fontWeight: '700',
  },
});
