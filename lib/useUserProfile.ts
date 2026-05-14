'use client';

import { useEffect, useState } from 'react';
import { getProfile, type LocalProfile } from './userProfile';

export function useUserProfile(userId: string | undefined): LocalProfile {
  const [profile, setProfile] = useState<LocalProfile>(() => getProfile(userId));

  useEffect(() => {
    setProfile(getProfile(userId));
    function onUpdate(e: Event) {
      const detail = (e as CustomEvent<{ userId: string }>).detail;
      if (!userId || detail?.userId === userId) setProfile(getProfile(userId));
    }
    window.addEventListener('profile:updated', onUpdate);
    window.addEventListener('storage', onUpdate);
    return () => {
      window.removeEventListener('profile:updated', onUpdate);
      window.removeEventListener('storage', onUpdate);
    };
  }, [userId]);

  return profile;
}
