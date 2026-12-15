import React from 'react';
import { User } from 'lucide-react';

export function UserAvatar({ user, className = '', size = 16 }) {
  if (user?.profile_image) {
    return (
      <img
        src={user.profile_image}
        alt=""
        className={`user-avatar-img ${className}`.trim()}
        width={size}
        height={size}
      />
    );
  }
  return <User size={size} className={className} aria-hidden={className ? undefined : true} />;
}
