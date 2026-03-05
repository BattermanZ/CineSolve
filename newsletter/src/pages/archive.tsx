import { useState } from 'react';
import { GetServerSideProps } from 'next';
import Head from 'next/head';
import { fetchNewsletters } from '@/lib/archive';
import { logger } from '@/lib/logger';
import { requirePageAuth } from '@/lib/page-auth';
import { format } from 'date-fns';
import Link from 'next/link';
import {
  Chip,
  Container,
  Paper,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  CircularProgress,
  IconButton,
  Box,
  Pagination,
  Stack
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import LogoutIcon from '@mui/icons-material/Logout';

interface Newsletter {
  id: string;
  title: string;
  html: string;
  sentAt: string;
  createdAt: string;
}

interface ArchivePageProps {
  newsletters: Newsletter[];
  pagination: {
    total: number;
    pages: number;
    current: number;
    limit: number;
  };
  error?: string;
}

export default function ArchivePage({ newsletters: initialNewsletters, pagination, error }: ArchivePageProps) {
  const [newsletters, setNewsletters] = useState(initialNewsletters);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; id: string | null }>({
    open: false,
    id: null
  });
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error';
  }>({
    open: false,
    message: '',
    severity: 'success'
  });

  const handleDeleteClick = (id: string) => {
    setDeleteDialog({ open: true, id });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.id) return;

    setIsDeleting(deleteDialog.id);
    setDeleteDialog({ open: false, id: null });

    try {
      logger.info('Starting delete operation', { id: deleteDialog.id });

      const response = await fetch(`/api/newsletters/${deleteDialog.id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete newsletter');
      }
      
      logger.info('Delete operation successful', { id: deleteDialog.id });
      setNewsletters(newsletters.filter(n => n.id !== deleteDialog.id));
      setSnackbar({
        open: true,
        message: 'Newsletter deleted successfully',
        severity: 'success'
      });
    } catch (error) {
      logger.error('Delete operation failed', {
        id: deleteDialog.id,
        error: error instanceof Error ? error.message : error
      });
      setSnackbar({
        open: true,
        message: error instanceof Error ? error.message : 'Failed to delete newsletter',
        severity: 'error'
      });
    } finally {
      setIsDeleting(null);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  };

  return (
    <>
      <Head>
        <title>Newsletter Archive - CineSolve</title>
        <meta name="description" content="Archive of all sent newsletters" />
      </Head>

      <Box
        component="header"
        sx={{
          position: 'relative',
          overflow: 'hidden',
          color: 'common.white',
          borderBottom: '1px solid',
          borderColor: 'rgba(255,255,255,0.12)',
          background:
            'linear-gradient(135deg, rgba(15,118,110,1) 0%, rgba(79,70,229,1) 100%)',
        }}
      >
        <Box sx={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.16)' }} />
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage: "url('/newsletter-pattern.svg')",
            opacity: 0.22,
          }}
        />
        <Container maxWidth="lg" sx={{ position: 'relative', py: { xs: 3, sm: 6 } }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Typography variant="h6" sx={{ fontWeight: 900, letterSpacing: -0.4 }}>
                CineSolve Newsletter
              </Typography>
              <Chip
                size="small"
                label="Internal"
                sx={{
                  color: 'common.white',
                  borderColor: 'rgba(255,255,255,0.35)',
                  backgroundColor: 'rgba(255,255,255,0.10)',
                }}
                variant="outlined"
              />
            </Stack>

            <Stack direction="row" gap={1}>
              <Link href="/" passHref>
                <Button
                  variant="contained"
                  startIcon={<ArrowBackIcon />}
                  sx={{
                    backgroundImage: 'none',
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    '&:hover': { backgroundColor: 'rgba(255,255,255,0.20)' },
                  }}
                >
                  Back to Builder
                </Button>
              </Link>
              <Button
                variant="contained"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                sx={{
                  backgroundImage: 'none',
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.22)',
                  '&:hover': { backgroundColor: 'rgba(255,255,255,0.20)' },
                }}
              >
                Logout
              </Button>
            </Stack>
          </Stack>

          <Stack spacing={1} sx={{ mt: { xs: 2.5, sm: 4 } }}>
            <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.05 }}>
              Newsletter archive
            </Typography>
            <Typography sx={{ color: 'rgba(255,255,255,0.86)', maxWidth: 720 }}>
              Browse sent newsletters and manage deletions.
            </Typography>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 4 } }}>
        <Stack spacing={{ xs: 2, sm: 3 }} sx={{ mt: { xs: -3, sm: -5 } }}>
          <Paper sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ sm: 'center' }}
              justifyContent="space-between"
              gap={1.5}
              sx={{ mb: 2 }}
            >
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 900, letterSpacing: -0.4 }}>
                  Archive
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {error ? 'There was an error loading newsletters.' : 'Sent newsletters are stored in the Watch app.'}
                </Typography>
              </Box>
              {!error ? (
                <Chip
                  size="small"
                  label={`${newsletters.length} shown • ${pagination.total} total`}
                  variant="outlined"
                />
              ) : null}
            </Stack>

        {error ? (
          <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', bgcolor: '#fff3f3' }}>
            <ErrorOutlineIcon sx={{ fontSize: 48, color: 'error.main', mb: 2 }} />
            <Typography variant="h6" color="error" gutterBottom>
              Error Loading Newsletters
            </Typography>
            <Typography color="error.dark" sx={{ mb: 2 }}>
              {error}
            </Typography>
            <Button
              variant="contained"
              onClick={() => window.location.reload()}
            >
              Try Again
            </Button>
          </Paper>
        ) : newsletters.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No newsletters found
            </Typography>
          </Paper>
        ) : (
          <Stack spacing={1.5}>
            {newsletters.map((newsletter) => (
              <Paper
                key={newsletter.id}
                variant="outlined"
                sx={{
                  p: { xs: 2, sm: 2.5 },
                  transition: 'all 0.2s',
                  borderColor: 'rgba(15,118,110,0.18)',
                  '&:hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: 2,
                    borderColor: 'rgba(79,70,229,0.28)',
                  },
                }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ sm: 'center' }}
                  gap={1.5}
                >
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: -0.3 }}>
                      {newsletter.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Sent on {format(new Date(newsletter.sentAt), 'MMMM d, yyyy')}
                    </Typography>
                  </Box>
                  <Stack direction="row" gap={1} alignItems="center">
                    <Link
                      href={`${process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL}/newsletters/${newsletter.id}`}
                      target="_blank"
                      passHref
                    >
                      <Button
                        startIcon={<VisibilityIcon />}
                        size="small"
                        variant="contained"
                        sx={{
                          backgroundImage: 'none',
                          backgroundColor: 'rgba(15,118,110,0.12)',
                          color: '#0f766e',
                          border: '1px solid rgba(15,118,110,0.22)',
                          '&:hover': { backgroundColor: 'rgba(15,118,110,0.18)' },
                        }}
                      >
                        View
                      </Button>
                    </Link>
                    <IconButton
                      onClick={() => handleDeleteClick(newsletter.id)}
                      disabled={isDeleting === newsletter.id}
                      color="error"
                      size="small"
                      sx={{
                        border: '1px solid rgba(211,47,47,0.25)',
                        backgroundColor: 'rgba(211,47,47,0.06)',
                        '&:hover': { backgroundColor: 'rgba(211,47,47,0.10)' },
                      }}
                    >
                      {isDeleting === newsletter.id ? (
                        <CircularProgress size={22} />
                      ) : (
                        <DeleteIcon />
                      )}
                    </IconButton>
                  </Stack>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}

        {pagination.pages > 1 && (
          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
            <Pagination
              count={pagination.pages}
              page={pagination.current}
              onChange={(_, page) => {
                window.location.href = `/archive?page=${page}`;
              }}
              color="primary"
              siblingCount={1}
              boundaryCount={1}
              showFirstButton
              showLastButton
            />
          </Box>
        )}
          </Paper>
        </Stack>

        <Dialog
          open={deleteDialog.open}
          onClose={() => setDeleteDialog({ open: false, id: null })}
        >
          <DialogTitle>Delete Newsletter</DialogTitle>
          <DialogContent>
            <Typography>
              Are you sure you want to delete this newsletter? This action cannot be undone.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setDeleteDialog({ open: false, id: null })}
              color="inherit"
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteConfirm}
              color="error"
              variant="contained"
              autoFocus
            >
              Delete
            </Button>
          </DialogActions>
        </Dialog>

        <Snackbar
          open={snackbar.open}
          autoHideDuration={6000}
          onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
        >
          <Alert
            onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
            severity={snackbar.severity}
            sx={{ width: '100%' }}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Container>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const authResult = requirePageAuth(context);
  if (authResult) return authResult;

  try {
    const page = Number(context.query.page) || 1;
    const { newsletters, pagination } = await fetchNewsletters(page);

    return {
      props: {
        newsletters,
        pagination,
      }
    };
  } catch (error) {
    logger.error('Failed to fetch newsletters:', { error });
    return {
      props: {
        newsletters: [],
        pagination: { total: 0, pages: 1, current: 1, limit: 10 },
        error: error instanceof Error ? error.message : 'Failed to load newsletters'
      }
    };
  }
}; 
