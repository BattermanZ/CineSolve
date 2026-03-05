import type { GetServerSidePropsContext, GetServerSidePropsResult } from 'next';
import { hasValidSession, isSessionAuthConfigured, isSessionAuthMisconfigured } from './session-auth';

type ProtectedResult = GetServerSidePropsResult<Record<string, never>>;

export function requirePageAuth(context: GetServerSidePropsContext): ProtectedResult | null {
  if (isSessionAuthMisconfigured()) {
    return {
      redirect: {
        destination: '/login?error=config',
        permanent: false,
      },
    };
  }

  if (!isSessionAuthConfigured()) {
    return null;
  }

  if (hasValidSession(context.req)) {
    return null;
  }

  const nextPath = context.resolvedUrl || '/';
  const encodedNext = encodeURIComponent(nextPath.startsWith('/') ? nextPath : '/');

  return {
    redirect: {
      destination: `/login?next=${encodedNext}`,
      permanent: false,
    },
  };
}

