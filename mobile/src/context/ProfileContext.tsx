import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { API_ENDPOINTS } from '../config/api';
import { useAuth } from './AuthContext';

type OwnProfilePayload = {
  user: {
    id: string;
    email?: string;
    username: string;
  };
  profile: any;
  apps: any[];
};

type ProfileContextValue = {
  ownProfile: OwnProfilePayload | null;
  ownCollections: any[];
  isLoading: boolean;
  refreshOwnProfile: (options?: { silent?: boolean }) => Promise<void>;
  setOwnProfile: React.Dispatch<React.SetStateAction<OwnProfilePayload | null>>;
  setOwnCollections: React.Dispatch<React.SetStateAction<any[]>>;
  reset: () => void;
};

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [ownProfile, setOwnProfile] = useState<OwnProfilePayload | null>(null);
  const [ownCollections, setOwnCollections] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const reset = useCallback(() => {
    setOwnProfile(null);
    setOwnCollections([]);
    setIsLoading(false);
  }, []);

  const refreshOwnProfile = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!isAuthenticated) {
        reset();
        return;
      }

      if (!options?.silent) {
        setIsLoading(true);
      }

      try {
        const [profileResponse, collectionsResponse] = await Promise.all([
          api.get(API_ENDPOINTS.PROFILE.ME),
          api.get(API_ENDPOINTS.COLLECTIONS.MY),
        ]);

        setOwnProfile({
          user: profileResponse.data.user,
          profile: profileResponse.data.profile,
          apps: profileResponse.data.apps || [],
        });
        setOwnCollections(collectionsResponse.data.collections || []);
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, reset]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      reset();
      return;
    }

    refreshOwnProfile().catch((error) => {
      console.error('Own profile load error:', error);
      setIsLoading(false);
    });
  }, [isAuthenticated, refreshOwnProfile, reset]);

  const value = useMemo<ProfileContextValue>(
    () => ({
      ownProfile,
      ownCollections,
      isLoading,
      refreshOwnProfile,
      setOwnProfile,
      setOwnCollections,
      reset,
    }),
    [isLoading, ownCollections, ownProfile, refreshOwnProfile, reset]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export const useOwnProfile = () => {
  const value = useContext(ProfileContext);
  if (!value) {
    throw new Error('useOwnProfile must be used within ProfileProvider');
  }
  return value;
};
