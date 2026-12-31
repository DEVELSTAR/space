import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { Save, Camera, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAuthToken } from '../services/authStorage';
import UserAvatar, { isAvatarImage } from '../components/UserAvatar';

/**
 * Center-crops and resizes an uploaded image file to 256x256 JPEG base64 Data URL.
 */
function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [avatarPreview, setAvatarPreview] = useState<string>(user?.profile_icon || 'user');
  const [pendingAvatarData, setPendingAvatarData] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const dataUrl = await resizeAvatarToDataUrl(file);
      setPendingAvatarData(dataUrl);
      setAvatarPreview(dataUrl);
      setRemoveAvatar(false);
    } catch (err: any) {
      setError(err?.message || 'Could not process selected image.');
    } finally {
      e.target.value = '';
    }
  }

  function handleRemovePhoto() {
    setPendingAvatarData(null);
    setAvatarPreview('user');
    setRemoveAvatar(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const token = getAuthToken();
      const payload: Record<string, unknown> = {
        name,
        email,
      };
      if (pendingAvatarData) {
        payload.avatar_data = pendingAvatarData;
      } else if (removeAvatar) {
        payload.remove_avatar = true;
      }
      if (password.trim()) {
        payload.password = password.trim();
      }

      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update profile');
      updateUser(data.user, data.token);
      setAvatarPreview(data.user?.profile_icon || 'user');
      setPendingAvatarData(null);
      setRemoveAvatar(false);
      setPassword('');
    } catch (err: any) {
      setError(err?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  }

  const hasPhoto = isAvatarImage(avatarPreview);

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <div className="surface-panel p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Account Settings</h1>
          <p className="text-xs muted-text mt-1">
            Changes here apply to Sankalp, English Studio, Exam Planner, and Dhan Tracker.
          </p>
        </div>

        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Profile Photo Upload */}
          <div>
            <label className="block text-xs font-semibold mb-2">Profile Photo</label>
            <div
              className="flex items-center gap-4 p-3.5 rounded-2xl border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)' }}
            >
              <UserAvatar profileIcon={avatarPreview} name={name || user?.name} size="xl" />
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="accent-btn px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{hasPhoto ? 'Change Photo' : 'Upload Photo'}</span>
                  </button>
                  {hasPhoto && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="ghost-btn px-3 py-2 text-xs inline-flex items-center gap-1.5 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] muted-text">
                  PNG, JPG, or WebP. Automatically cropped to a square avatar.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Display Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="soft-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="soft-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">New Password (optional)</label>
            <input
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave blank to keep current password"
              className="soft-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="accent-btn w-full py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
