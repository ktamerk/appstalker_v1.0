import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { launchCamera, launchImageLibrary, Asset, ImagePickerResponse } from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import AppIcon from '../../components/AppIcon';

import api from '../../services/api';
import { API_ENDPOINTS } from '../../config/api';
import { useOwnProfile } from '../../context/ProfileContext';
import { colors, layout, radius, shadows, spacing, typography } from '../../theme/tokens';

export default function EditProfileScreen({ navigation }: any) {
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showApps, setShowApps] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);
  const [links, setLinks] = useState<any[]>([]);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkPlatform, setNewLinkPlatform] = useState('');
  const [loading, setLoading] = useState(false);
  const { ownProfile, refreshOwnProfile } = useOwnProfile();

  useEffect(() => {
    if (ownProfile) {
      hydrateForm(ownProfile);
      return;
    }

    loadProfile();
  }, [ownProfile]);

  const hydrateForm = (payload: any) => {
    const profile = payload.profile;
    setDisplayName(profile.displayName);
    setBio(profile.bio || '');
    setAvatarUrl(profile.avatarUrl || '');
    setShowApps(profile.showApps);
    setIsPrivate(profile.isPrivate);
    setLinks(profile.links || []);
  };

  const loadProfile = async () => {
    try {
      const response = await api.get(API_ENDPOINTS.PROFILE.ME);
      hydrateForm(response.data);
    } catch (error) {
      console.error('Load profile error:', error);
    }
  };

  const buildDataUri = async (asset: Asset): Promise<string | null> => {
    if (asset.base64) {
      const mime = asset.type || 'image/jpeg';
      return `data:${mime};base64,${asset.base64}`;
    }

    if (asset.uri) {
      try {
        const path = asset.uri.startsWith('file://') ? asset.uri.replace('file://', '') : asset.uri;
        const base64Data = await RNFS.readFile(path, 'base64');
        const mime = asset.type || 'image/jpeg';
        return `data:${mime};base64,${base64Data}`;
      } catch (error) {
        console.error('Avatar encode error:', error);
      }
    }

    return null;
  };

  const createImagePickerHandler = async (mode: 'camera' | 'library') => {
    const picker = mode === 'camera' ? launchCamera : launchImageLibrary;
    const response: ImagePickerResponse = await picker({
      mediaType: 'photo',
      includeBase64: true,
      quality: 0.7,
      maxHeight: 1024,
      maxWidth: 1024,
    });

    if (response.didCancel) return;
    if (response.errorCode) {
      Alert.alert('Photo error', response.errorMessage || 'Unable to access selected image.');
      return;
    }

    const asset: Asset | undefined = response.assets?.[0];
    if (!asset) return;

    const dataUri = await buildDataUri(asset);
    if (!dataUri) {
      Alert.alert('Photo error', 'Unable to process the selected photo.');
      return;
    }

    setAvatarUrl(dataUri);
  };

  const selectPhoto = () => {
    Alert.alert('Change photo', 'Choose a source', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Camera', onPress: () => createImagePickerHandler('camera') },
      { text: 'Gallery', onPress: () => createImagePickerHandler('library') },
    ]);
  };

  const handleUpdate = async () => {
    setLoading(true);
    try {
      if (newLinkUrl.trim()) {
        const response = await api.post(API_ENDPOINTS.PROFILE.LINKS, {
          platform: newLinkPlatform || 'link',
          label: newLinkLabel || newLinkPlatform || 'Link',
          url: newLinkUrl.trim(),
        });
        setLinks((prev) => [...prev, response.data.link]);
        setNewLinkLabel('');
        setNewLinkPlatform('');
        setNewLinkUrl('');
      }

      await api.put(API_ENDPOINTS.PROFILE.UPDATE, {
        displayName,
        bio,
        avatarUrl,
        showApps,
        isPrivate,
      });

      await refreshOwnProfile({ silent: true });

      Alert.alert('Success', 'Profile updated successfully', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveLink = async (linkId: string) => {
    try {
      await api.delete(API_ENDPOINTS.PROFILE.LINK(linkId));
      setLinks((prev) => prev.filter((link) => link.id !== linkId));
      await refreshOwnProfile({ silent: true });
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'Failed to remove link');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.goBack()}>
          <AppIcon name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Edit profile</Text>
        <View style={styles.navButtonPlaceholder} />
      </View>

      <View style={styles.heroCard}>
        <TouchableOpacity style={styles.avatarContainer} onPress={selectPhoto}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{displayName?.[0]?.toUpperCase() || 'A'}</Text>
            </View>
          )}
        </TouchableOpacity>
        <Text style={styles.changePhotoText}>Change photo</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Display name</Text>
          <View style={styles.inputField}>
            <TextInput
              style={styles.input}
              placeholder="Jordan Lee"
              placeholderTextColor={colors.textSoft}
              value={displayName}
              onChangeText={setDisplayName}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Bio</Text>
          <View style={[styles.inputField, styles.textArea]}>
            <TextInput
              style={styles.input}
              placeholder="Tell people how you discover apps..."
              placeholderTextColor={colors.textSoft}
              value={bio}
              onChangeText={setBio}
              multiline
            />
          </View>
        </View>

        <View style={styles.toggleCard}>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleTitle}>Show apps on profile</Text>
            <Text style={styles.toggleSubtitle}>When off, your visible stack disappears.</Text>
          </View>
          <Switch
            value={showApps}
            onValueChange={setShowApps}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.white}
          />
        </View>

        <View style={styles.toggleCard}>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleTitle}>Private profile</Text>
            <Text style={styles.toggleSubtitle}>Approve new followers manually.</Text>
          </View>
          <Switch
            value={isPrivate}
            onValueChange={setIsPrivate}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.white}
          />
        </View>
      </View>

      <View style={styles.linksCard}>
        <Text style={styles.sectionTitle}>Links</Text>

        {links.map((link) => (
          <View key={link.id} style={styles.linkRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkLabel}>{link.label || link.platform}</Text>
              <Text style={styles.linkUrl}>{link.url}</Text>
            </View>
            <TouchableOpacity onPress={() => handleRemoveLink(link.id)}>
              <Text style={styles.linkRemove}>Remove</Text>
            </TouchableOpacity>
          </View>
        ))}

        <View style={styles.linkComposer}>
          <TextInput
            style={styles.composerInput}
            placeholder="Platform"
            placeholderTextColor={colors.textSoft}
            value={newLinkPlatform}
            onChangeText={setNewLinkPlatform}
          />
          <TextInput
            style={styles.composerInput}
            placeholder="Label"
            placeholderTextColor={colors.textSoft}
            value={newLinkLabel}
            onChangeText={setNewLinkLabel}
          />
          <TextInput
            style={[styles.composerInput, styles.composerInputFull]}
            placeholder="https://"
            placeholderTextColor={colors.textSoft}
            value={newLinkUrl}
            onChangeText={setNewLinkUrl}
          />
        </View>
      </View>

      <TouchableOpacity
        style={[styles.saveButton, loading && styles.saveButtonDisabled]}
        onPress={handleUpdate}
        disabled={loading}
      >
        <Text style={styles.saveButtonText}>{loading ? 'Saving...' : 'Save changes'}</Text>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  navButtonPlaceholder: {
    width: 40,
    height: 40,
  },
  navTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  heroCard: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.card,
  },
  avatarContainer: {
    alignSelf: 'center',
    borderRadius: 38,
    padding: 4,
    backgroundColor: colors.primarySoft,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 34,
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 34,
    backgroundColor: colors.text,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: colors.white,
    fontSize: typography.display,
    fontWeight: '700',
  },
  changePhotoText: {
    textAlign: 'center',
    color: colors.primary,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: typography.bodySm,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  inputField: {
    backgroundColor: colors.backgroundElevated,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textArea: {
    minHeight: 110,
  },
  input: {
    paddingVertical: 12,
    fontSize: typography.body,
    color: colors.text,
  },
  toggleCard: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.backgroundElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  toggleCopy: {
    flex: 1,
    paddingRight: spacing.md,
  },
  toggleTitle: {
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
  },
  toggleSubtitle: {
    fontSize: typography.bodySm,
    color: colors.textMuted,
    marginTop: 2,
  },
  linksCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.soft,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.h3,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  linkLabel: {
    color: colors.text,
    fontWeight: '700',
  },
  linkUrl: {
    color: colors.textSoft,
    fontSize: typography.bodySm,
    marginTop: 2,
  },
  linkRemove: {
    color: colors.danger,
    fontWeight: '700',
  },
  linkComposer: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  composerInput: {
    backgroundColor: colors.backgroundElevated,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerInputFull: {
    minHeight: 46,
  },
  saveButton: {
    marginTop: spacing.xl,
    backgroundColor: colors.text,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: colors.borderStrong,
  },
  saveButtonText: {
    color: colors.white,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
