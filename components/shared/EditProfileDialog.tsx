'use client';

import { useRef, useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { getProfile, setProfile, fileToDataUrl, type LocalProfile } from '@/lib/userProfile';
import { Camera, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function EditProfileDialog({ open, onOpenChange }: Props) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [profile, setProfileState] = useState<LocalProfile>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && user?.id) setProfileState(getProfile(user.id));
  }, [open, user?.id]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Pick an image file');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be under 2MB');
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setProfileState((p) => ({ ...p, avatarDataUrl: dataUrl }));
  }

  function removeAvatar() {
    setProfileState((p) => ({ ...p, avatarDataUrl: undefined }));
  }

  function save() {
    if (!user?.id) return;
    setSaving(true);
    setProfile(user.id, profile);
    toast.success('Profile updated');
    setSaving(false);
    onOpenChange(false);
  }

  const initial = user?.email?.[0]?.toUpperCase() ?? 'U';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Update your display name and profile picture.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 mt-2">
          <div className="relative">
            <div className="w-24 h-24 rounded-full overflow-hidden bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white text-3xl font-bold shadow-theme-md">
              {profile.avatarDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatarDataUrl} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                <span>{initial}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-brand-500 hover:bg-brand-600 text-white flex items-center justify-center shadow-theme-md ring-4 ring-white dark:ring-gray-900 transition-colors"
              aria-label="Upload picture"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPick}
          />
          {profile.avatarDataUrl && (
            <button
              type="button"
              onClick={removeAvatar}
              className="flex items-center gap-1.5 text-xs font-medium text-error-600 hover:text-error-700 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove picture
            </button>
          )}
        </div>

        <div className="space-y-4 mt-4">
          <div>
            <Label>Display name</Label>
            <Input
              placeholder={user?.email ?? ''}
              value={profile.displayName ?? ''}
              onChange={(e) => setProfileState((p) => ({ ...p, displayName: e.target.value }))}
            />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={user?.email ?? ''} disabled />
          </div>
          <div>
            <Label>Role</Label>
            <Input value={user?.role ?? ''} disabled />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>Save changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
