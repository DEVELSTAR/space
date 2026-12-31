import { useState } from 'react';

export function isAvatarImage(profileIcon?: string | null): boolean {
  if (!profileIcon) return false;
  return (
    profileIcon.startsWith('/uploads/') ||
    profileIcon.startsWith('data:image/') ||
    profileIcon.startsWith('http://') ||
    profileIcon.startsWith('https://')
  );
}

interface UserAvatarProps {
  profileIcon?: string | null;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[11px] rounded-lg',
  sm: 'w-8 h-8 text-xs rounded-xl',
  md: 'w-10 h-10 text-sm rounded-xl',
  lg: 'w-12 h-12 text-base rounded-2xl',
  xl: 'w-20 h-20 text-2xl rounded-2xl',
};

export default function UserAvatar({
  profileIcon,
  name,
  size = 'md',
  className = '',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (name || 'U').trim().charAt(0).toUpperCase() || 'U';
  const showImage = isAvatarImage(profileIcon) && !imgFailed;

  if (showImage) {
    return (
      <img
        src={profileIcon!}
        alt={name || 'Profile'}
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} object-cover shrink-0 border ${className}`}
        style={{ borderColor: 'var(--border-soft)' }}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} flex items-center justify-center font-display font-bold shrink-0 ${className}`}
      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
    >
      {initial}
    </div>
  );
}
