import { useState } from 'react';
import type { GetServerSideProps } from 'next';
import { useRouter } from 'next/router';
import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  getLoginRedirectDestination,
  hasValidSession,
  isSessionAuthConfigured,
  isSessionAuthMisconfigured,
} from '@/lib/session-auth';

type LoginPageProps = {
  nextPath: string;
  configError: boolean;
};

export default function LoginPage({ nextPath, configError }: LoginPageProps) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Login failed');
      }

      await router.replace(nextPath || '/');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Paper sx={{ p: 4 }}>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 900, letterSpacing: -0.4 }}>
              Sign In
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Enter the admin password to access the newsletter app.
            </Typography>
          </Box>

          {configError ? (
            <Alert severity="error">
              Session auth is not fully configured. Set `NEWSLETTER_ADMIN_PASSWORD_HASH` and
              `NEWSLETTER_SESSION_SECRET`.
            </Alert>
          ) : null}

          {error ? <Alert severity="error">{error}</Alert> : null}

          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <TextField
                type="password"
                label="Admin password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                fullWidth
                required
              />
              <Button type="submit" variant="contained" disabled={submitting || configError}>
                {submitting ? 'Signing in...' : 'Sign in'}
              </Button>
            </Stack>
          </Box>
        </Stack>
      </Paper>
    </Container>
  );
}

export const getServerSideProps: GetServerSideProps<LoginPageProps> = async (context) => {
  const nextPath = getLoginRedirectDestination(context.query.next);
  const configError = isSessionAuthMisconfigured();

  if (!configError && !isSessionAuthConfigured()) {
    return {
      redirect: {
        destination: '/',
        permanent: false,
      },
    };
  }

  if (hasValidSession(context.req)) {
    return {
      redirect: {
        destination: nextPath || '/',
        permanent: false,
      },
    };
  }

  return {
    props: {
      nextPath,
      configError: configError || context.query.error === 'config',
    },
  };
};

