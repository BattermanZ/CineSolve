import { useEffect, useState } from 'react';
import { CircularProgress, Box, Button, Snackbar, Alert, Paper, Typography } from '@mui/material';
import { NotionMovie } from '@/types/notion';

export default function Preview() {
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [introduction, setIntroduction] = useState('');
  const [movies, setMovies] = useState<NotionMovie[]>([]);
  const [htmlPreview, setHtmlPreview] = useState('');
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

      const { introduction: intro, movies: moviesList } = JSON.parse(storedData);
      setIntroduction(intro || '');
      setMovies(moviesList);
      
      // Generate HTML preview
      fetchHtmlPreview(intro || '', moviesList);
      setLoading(false);
    } catch (error) {
      console.error('Failed to load preview data:', error);
      setSnackbar({
        open: true,
        message: 'Failed to load preview data. Please try again.',
        severity: 'error',
      });
      setLoading(false);
    }
  }, []);

  const fetchHtmlPreview = async (intro: string, moviesList: NotionMovie[]) => {
    try {
      const response = await fetch('/api/send-newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Preview-Only': 'true', // Add this header to indicate preview mode
        },
        body: JSON.stringify({
          introduction: intro,
          movies: moviesList,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch preview');
      }

      const data = await response.json();
      setHtmlPreview(data.html);
    } catch (error) {
      console.error('Failed to fetch preview:', error);
    }
  };

  const handleSendNewsletter = async () => {
    try {
      setSending(true);
      
      const response = await fetch('/api/send-newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          introduction,
          movies,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send newsletter');
      }

      setSnackbar({
        open: true,
        message: 'Newsletter sent successfully!',
        severity: 'success',
      });
    } catch (error) {
      console.error('Failed to send newsletter:', error);
      setSnackbar({
        open: true,
        message: error instanceof Error ? error.message : 'Failed to send newsletter. Please try again.',
        severity: 'error',
      });
    } finally {
      setSending(false);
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
        <Box 
          sx={{ 
            maxWidth: '800px', 
            margin: '0 auto',
            backgroundColor: '#ffffff',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            borderRadius: '4px',
            overflow: 'hidden'
          }}
        >
          <Box
            sx={{
              backgroundColor: '#fff',
              p: 0,
              '& > *': { maxWidth: '100%' },
              '& img': { maxWidth: '100%', height: 'auto' },
              '& a': { color: 'inherit', textDecoration: 'none' }
            }}
            dangerouslySetInnerHTML={{ __html: htmlPreview }}
          />
        </Box>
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