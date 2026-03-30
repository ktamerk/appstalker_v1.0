import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import LoginScreen from './src/screens/auth/LoginScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';
import FeedScreen from './src/screens/feed/FeedScreen';
import ProfileScreen from './src/screens/profile/ProfileScreen';
import EditProfileScreen from './src/screens/profile/EditProfileScreen';
import FollowersListScreen from './src/screens/profile/FollowersListScreen';
import SearchScreen from './src/screens/search/SearchScreen';
import NotificationsScreen from './src/screens/notifications/NotificationsScreen';
import ManageAppsScreen from './src/screens/apps/ManageAppsScreen';
import SettingsScreen from './src/screens/settings/SettingsScreen';
import LikedProfilesScreen from './src/screens/settings/LikedProfilesScreen';
import HelpScreen from './src/screens/settings/HelpScreen';
import AboutScreen from './src/screens/settings/AboutScreen';
import AppDetailScreen from './src/screens/apps/AppDetailScreen';
import SplashScreen from './src/components/SplashScreen';
import CollectionDetailScreen from './src/screens/profile/CollectionDetailScreen';
import { NotificationsProvider, useNotifications } from './src/context/NotificationsContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ProfileProvider } from './src/context/ProfileContext';
import { colors, layout, radius, shadows } from './src/theme/tokens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_CONFIG: Record<'Feed' | 'Search' | 'Notifications' | 'Profile', { label: string }> = {
  Feed: { label: 'Home' },
  Search: { label: 'People' },
  Notifications: { label: 'Inbox' },
  Profile: { label: 'Profile' },
};

function TabGlyph({
  routeName,
  color,
}: {
  routeName: keyof typeof TAB_CONFIG;
  color: string;
}) {
  if (routeName === 'Feed') {
    return (
      <View style={tabStyles.glyphFrame}>
        <View style={[tabStyles.homeRoof, { borderBottomColor: color }]} />
        <View style={[tabStyles.homeBody, { borderColor: color }]} />
        <View style={[tabStyles.homeDoor, { backgroundColor: color }]} />
      </View>
    );
  }

  if (routeName === 'Search') {
    return (
      <View style={tabStyles.glyphFrame}>
        <View style={[tabStyles.peopleHeadLarge, { borderColor: color }]} />
        <View style={[tabStyles.peopleHeadSmall, { borderColor: color }]} />
        <View style={[tabStyles.peopleBodyLarge, { borderColor: color }]} />
        <View style={[tabStyles.peopleBodySmall, { borderColor: color }]} />
      </View>
    );
  }

  if (routeName === 'Notifications') {
    return (
      <View style={tabStyles.glyphFrame}>
        <View style={[tabStyles.inboxTray, { borderColor: color }]} />
        <View style={[tabStyles.inboxFlapLeft, { borderColor: color }]} />
        <View style={[tabStyles.inboxFlapRight, { borderColor: color }]} />
      </View>
    );
  }

  return (
    <View style={tabStyles.glyphFrame}>
      <View style={[tabStyles.profileHead, { borderColor: color }]} />
      <View style={[tabStyles.profileBody, { borderColor: color }]} />
    </View>
  );
}

function TabIcon({ routeName, focused }: { routeName: keyof typeof TAB_CONFIG; focused: boolean }) {
  const { label } = TAB_CONFIG[routeName];
  const iconColor = focused ? colors.white : colors.textMuted;

  return (
    <View style={tabStyles.tabItem}>
      <View style={[tabStyles.iconPill, focused && tabStyles.iconPillActive]}>
        <TabGlyph routeName={routeName} color={iconColor} />
      </View>
      <Text style={[tabStyles.tabLabel, focused && tabStyles.tabLabelActive]}>{label}</Text>
    </View>
  );
}

function MainTabs() {
  const { unreadCount } = useNotifications();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          borderTopWidth: 0,
          backgroundColor: colors.backgroundElevated,
          height: 84,
          paddingBottom: 12,
          paddingTop: 10,
          paddingHorizontal: layout.screenPadding,
          ...shadows.card,
        },
        tabBarBadge: route.name === 'Notifications' && unreadCount > 0 ? unreadCount : undefined,
        tabBarBadgeStyle: {
          backgroundColor: colors.accent,
          color: '#fff',
          fontWeight: '700',
        },
        tabBarIcon: ({ focused }) => {
          return <TabIcon routeName={route.name as keyof typeof TAB_CONFIG} focused={focused} />;
        },
      })}
    >
      <Tab.Screen name="Feed" component={FeedScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Notifications" component={NotificationsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const tabStyles = StyleSheet.create({
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  glyphFrame: {
    width: 20,
    height: 20,
    position: 'relative',
  },
  iconPill: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  iconPillActive: {
    backgroundColor: colors.primary,
    ...shadows.primary,
  },
  tabLabel: {
    fontSize: 11,
    color: colors.textSoft,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: colors.text,
  },
  homeRoof: {
    position: 'absolute',
    top: 0,
    left: 2,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  homeBody: {
    position: 'absolute',
    left: 4,
    top: 7,
    width: 12,
    height: 10,
    borderWidth: 2,
    borderTopWidth: 1.5,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  homeDoor: {
    position: 'absolute',
    left: 8,
    top: 11,
    width: 4,
    height: 6,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  peopleHeadLarge: {
    position: 'absolute',
    top: 1,
    left: 2,
    width: 8,
    height: 8,
    borderWidth: 2,
    borderRadius: 999,
    backgroundColor: 'transparent',
  },
  peopleHeadSmall: {
    position: 'absolute',
    top: 3,
    right: 1,
    width: 6,
    height: 6,
    borderWidth: 2,
    borderRadius: 999,
    backgroundColor: 'transparent',
  },
  peopleBodyLarge: {
    position: 'absolute',
    left: 1,
    bottom: 2,
    width: 10,
    height: 7,
    borderWidth: 2,
    borderTopWidth: 2,
    borderBottomWidth: 0,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: 'transparent',
  },
  peopleBodySmall: {
    position: 'absolute',
    right: 0,
    bottom: 3,
    width: 8,
    height: 6,
    borderWidth: 2,
    borderTopWidth: 2,
    borderBottomWidth: 0,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    backgroundColor: 'transparent',
  },
  inboxTray: {
    position: 'absolute',
    left: 1,
    right: 1,
    bottom: 2,
    height: 11,
    borderWidth: 2,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: 'transparent',
  },
  inboxFlapLeft: {
    position: 'absolute',
    left: 3,
    top: 6,
    width: 6,
    height: 6,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '-35deg' }],
  },
  inboxFlapRight: {
    position: 'absolute',
    right: 3,
    top: 6,
    width: 6,
    height: 6,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '35deg' }],
  },
  profileHead: {
    position: 'absolute',
    top: 1,
    left: 5,
    width: 10,
    height: 10,
    borderWidth: 2,
    borderRadius: 999,
    backgroundColor: 'transparent',
  },
  profileBody: {
    position: 'absolute',
    left: 3,
    bottom: 2,
    width: 14,
    height: 7,
    borderWidth: 2,
    borderTopWidth: 2,
    borderBottomWidth: 0,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    backgroundColor: 'transparent',
  },
});

function AppShell() {
  const { isAuthenticated, isLoading, login, logout } = useAuth();

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <NotificationsProvider isAuthenticated={isAuthenticated}>
      <ProfileProvider>
        <NavigationContainer>
          <Stack.Navigator>
            {!isAuthenticated ? (
              <Stack.Group screenOptions={{ headerShown: false }}>
                <Stack.Screen name="Login">
                  {(props) => <LoginScreen {...props} onLogin={login} />}
                </Stack.Screen>
                <Stack.Screen name="Register" component={RegisterScreen} />
              </Stack.Group>
            ) : (
              <>
                <Stack.Screen
                  name="MainTabs"
                  component={MainTabs}
                  options={{ headerShown: false }}
                />
                <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: '' }} />
                <Stack.Screen name="ManageApps" component={ManageAppsScreen} options={{ title: '' }} />
                <Stack.Screen name="Settings" options={{ title: '' }}>
                  {(props) => <SettingsScreen {...props} onLogout={logout} />}
                </Stack.Screen>
                <Stack.Screen name="UserProfile" component={ProfileScreen} options={{ title: '' }} />
                <Stack.Screen
                  name="FollowersList"
                  component={FollowersListScreen}
                  options={{ title: '' }}
                />
                <Stack.Screen
                  name="AppDetail"
                  component={AppDetailScreen}
                  options={{ title: '' }}
                />
                <Stack.Screen name="LikedProfiles" component={LikedProfilesScreen} options={{ title: '' }} />
                <Stack.Screen name="Help" component={HelpScreen} options={{ title: '' }} />
                <Stack.Screen name="About" component={AboutScreen} options={{ title: '' }} />
                <Stack.Screen name="CollectionDetail" component={CollectionDetailScreen} options={{ title: '' }} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </ProfileProvider>
    </NotificationsProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
