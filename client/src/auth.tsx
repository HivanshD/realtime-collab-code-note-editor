import React from 'react';
import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';

const domain = import.meta.env.VITE_AUTH0_DOMAIN;
const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (!domain || !clientId) return <>{children}</>;
  return (
    <Auth0Provider
      domain={domain}
      clientId={clientId}
      authorizationParams={{ redirect_uri: window.location.origin }}
      useRefreshTokens
      cacheLocation="localstorage"
    >
      {children}
    </Auth0Provider>
  );
}

export function useUser() {
  const a = useAuth0();
  if (!domain || !clientId) {
    return {
      isAuthenticated: true,
      user: {
        name: localStorage.getItem('guestName') || (() => {
          const n = 'User-' + Math.random().toString(36).slice(2,6);
          localStorage.setItem('guestName', n); return n;
        })(),
        sub: localStorage.getItem('guestSub') || (() => {
          const id = (crypto as any).randomUUID?.() || String(Math.random());
          localStorage.setItem('guestSub', id); return id;
        })(),
        picture: ''
      },
      loginWithRedirect: async () => {},
      logout: () => {},
      isLoading: false
    } as any;
  }
  return a;
}
