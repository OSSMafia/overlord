import type { AppRole } from '@overlord/core';
import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      appUserId: string;
      role: AppRole;
    } & DefaultSession['user'];
    graphAccessToken?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    appUserId?: string;
    role?: AppRole;
    graphAccessToken?: string;
    graphRefreshToken?: string;
    graphExpiresAt?: number;
  }
}
