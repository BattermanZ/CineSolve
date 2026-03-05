import { useEffect, useState } from 'react';
import type { GetServerSideProps } from 'next';
import { CircularProgress, Box, Button, Snackbar, Alert } from '@mui/material';
import { logger } from '@/lib/logger';
import { requirePageAuth } from '@/lib/page-auth';

export default function Preview() {
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error';
  }>({
    open: false,
    message: '',
    severity: 'success',
  });

  useEffect(() => {
    async function loadPreview() {
      try {
        const storedData = localStorage.getItem('previewData');
        if (!storedData) {
          setSnackbar({
            open: true,
            message: 'No preview data found. Please go back and select content.',
            severity: 'error',
          });
          setLoading(false);
          return;
        }

        const { introduction, movies, subject } = JSON.parse(storedData);
        
        // Generate HTML preview
        const response = await fetch('/api/send-newsletter', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Preview-Only': 'true',
          },
          body: JSON.stringify({
            introduction,
            movies,
            subject
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to generate preview');
        }

        const data = await response.json();
        if (!data.html) {
          throw new Error('No HTML content received');
        }

        // Set the HTML content
        setPreviewHtml(data.html);
        setLoading(false);
      } catch (error) {
        logger.error('Failed to load preview', { error });
        setSnackbar({
          open: true,
          message: error instanceof Error ? error.message : 'Failed to load preview',
          severity: 'error',
        });
        setLoading(false);
      }
    }

    loadPreview();
  }, []);

  const handleSendNewsletter = async () => {
    try {
      setSending(true);
      const storedData = localStorage.getItem('previewData');
      if (!storedData) {
        throw new Error('No newsletter data found');
      }

      const { introduction, movies, subject } = JSON.parse(storedData);
      const response = await fetch('/api/send-newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          introduction,
          movies,
          subject
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send newsletter');
      }
      
      setSnackbar({
        open: true,
        message: `Newsletter sent successfully! Campaign ID: ${data.campaignId}`,
        severity: 'success'
      });
    } catch (error) {
      setSnackbar({
        open: true,
        message: error instanceof Error ? error.message : 'Failed to send newsletter',
        severity: 'error'
      });
    } finally {
      setSending(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
      <Box mb={4} display="flex" justifyContent="center">
        <Button
          variant="outlined"
          color="inherit"
          onClick={handleLogout}
          sx={{ position: 'fixed', top: 20, left: 20, zIndex: 1000 }}
        >
          Logout
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={handleSendNewsletter}
          disabled={sending}
          sx={{ position: 'fixed', bottom: 20, zIndex: 1000 }}
        >
          {sending ? 'Sending...' : 'Send Newsletter'}
        </Button>
      </Box>

      <Box p={3} sx={{ backgroundColor: '#f5f5f5', minHeight: '100vh' }}>
        {previewHtml ? (
          <Box
            sx={{
              maxWidth: '800px',
              margin: '0 auto',
              backgroundColor: '#ffffff',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
              borderRadius: '4px',
              overflow: 'hidden',
            }}
          >
            <iframe
              title="Newsletter preview"
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer"
              srcDoc={previewHtml}
              style={{ width: '100%', height: '85vh', border: '0' }}
            />
          </Box>
        ) : (
          <Box 
            sx={{ 
              maxWidth: '800px', 
              margin: '0 auto',
              backgroundColor: '#ffffff',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
              borderRadius: '4px',
              p: 4,
              textAlign: 'center'
            }}
          >
            No preview content available
          </Box>
        )}
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
} 

export const getServerSideProps: GetServerSideProps = async (context) => {
  const authResult = requirePageAuth(context);
  if (authResult) return authResult;

  return {
    props: {},
  };
};
