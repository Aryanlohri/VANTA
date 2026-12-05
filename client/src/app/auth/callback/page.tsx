'use client';

import { useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LoadingSphere } from '@/components/ui/LoadingSphere';
import { useAuthStore } from '@/lib/auth';
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setToken, loadUser } = useAuthStore();
  // Prevent the effect from running twice in React StrictMode
  const exchanged = useRef(false);

  useEffect(() => {
    if (exchanged.current) return;

    const code = searchParams.get('code');

    if (!code) {
      // No code means auth failed or URL was tampered — send to login
      router.replace('/login');
      return;
    }

    // Validate basic code format before sending to server (64 hex chars)
    if (!/^[0-9a-f]{64}$/.test(code)) {
      console.error('Invalid auth code format');
      router.replace('/login');
      return;
    }

    exchanged.current = true;

    // Exchange the one-time code for the actual JWT.
    // The code is only valid for 60 seconds and is consumed on first use.
    // The JWT itself was never in the URL — only this opaque code was.
    axios
      .post(`${API_URL}/auth/exchange`, { code })
      .then((res) => {
        const { accessToken } = res.data.data;
        setToken(accessToken);
        return loadUser();
      })
      .then(() => {
        const returnTo = localStorage.getItem('aicr_return_to');
        localStorage.removeItem('aicr_return_to');
        const isSafeInternalPath =
          typeof returnTo === 'string' &&
          returnTo.startsWith('/') &&
          !returnTo.startsWith('//') &&
          !returnTo.startsWith('/\\') &&
          !/[\x00-\x1f\x7f\\]/.test(returnTo);
        router.replace(isSafeInternalPath ? returnTo : '/dashboard');
      })
      .catch((err) => {
        console.error('Auth code exchange failed:', err?.response?.data?.error?.message || err.message);
        // Code expired or was already used — force a fresh login
        router.replace('/login');
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <LoadingSphere
      fullScreen
      state="connecting"
      label="Authenticating workspace..."
    />
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<LoadingSphere fullScreen state="connecting" label="Authenticating workspace..." />}>
      <CallbackContent />
    </Suspense>
  );
}
