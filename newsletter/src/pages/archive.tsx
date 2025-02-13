import { useState } from 'react';
import { GetServerSideProps } from 'next';
import Head from 'next/head';
import { fetchNewsletters, deleteNewsletter } from '@/lib/archive';
import { logger } from '@/lib/logger';
import { format } from 'date-fns';
import Link from 'next/link';
import {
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
  Box
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';

interface Newsletter {
  id: string;
  title: string;
  html: string;
  sentAt: string;
  createdAt: string;
}

interface ArchivePageProps {
  newsletters: Newsletter[];
  total: number;
  currentPage: number;
  error?: string;
}

export default function ArchivePage({ newsletters: initialNewsletters, total, currentPage, error }: ArchivePageProps) {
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white py-12">
      <Head>
        <title>Newsletter Archive - CineSolve</title>
        <meta name="description" content="Archive of all sent newsletters" />
      </Head>

      <Container maxWidth="lg">
        <Box sx={{ mb: 6 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            Newsletter Archive
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            Browse and manage all sent newsletters
          </Typography>
        </Box>

        {error ? (
          <Paper sx={{ p: 4, textAlign: 'center', bgcolor: '#fff3f3' }}>
            <ErrorOutlineIcon sx={{ fontSize: 48, color: 'error.main', mb: 2 }} />
            <Typography variant="h6" color="error" gutterBottom>
              Error Loading Newsletters
            </Typography>
            <Typography color="error.dark">
              {error}
            </Typography>
            <Button
              variant="contained"
              color="primary"
              onClick={() => window.location.reload()}
              sx={{ mt: 2 }}
            >
              Try Again
            </Button>
          </Paper>
        ) : newsletters.length === 0 ? (
          <Paper sx={{ p: 4, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No newsletters found
            </Typography>
          </Paper>
        ) : (
          <div className="space-y-4">
            {newsletters.map((newsletter) => (
              <Paper
                key={newsletter.id}
                sx={{
                  p: 3,
                  transition: 'all 0.2s',
                  '&:hover': {
                    transform: 'translateY(-2px)',
                    boxShadow: 2
                  }
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <Typography variant="h6" gutterBottom>
                      {newsletter.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Sent on {format(new Date(newsletter.sentAt), 'MMMM d, yyyy')}
                    </Typography>
                  </div>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Link
                      href={`${process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL}/newsletters/${newsletter.id}`}
                      target="_blank"
                      passHref
                    >
                      <Button
                        variant="outlined"
                        startIcon={<VisibilityIcon />}
                        size="small"
                      >
                        View
                      </Button>
                    </Link>
                    <IconButton
                      onClick={() => handleDeleteClick(newsletter.id)}
                      disabled={isDeleting === newsletter.id}
                      color="error"
                      size="small"
                    >
                      {isDeleting === newsletter.id ? (
                        <CircularProgress size={24} />
                      ) : (
                        <DeleteIcon />
                      )}
                    </IconButton>
                  </Box>
                </Box>
              </Paper>
            ))}
          </div>
        )}

        {total > 10 && (
          <Box sx={{ mt: 4, display: 'flex', justifyContent: 'center' }}>
            <div className="flex space-x-1">
              {Array.from({ length: Math.ceil(total / 10) }, (_, i) => i + 1).map((page) => (
                <Link
                  key={page}
                  href={`/archive?page=${page}`}
                  passHref
                >
                  <Button
                    variant={currentPage === page ? 'contained' : 'outlined'}
                    size="small"
                    sx={{ minWidth: 40 }}
                  >
                    {page}
                  </Button>
                </Link>
              ))}
            </div>
          </Box>
        )}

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
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async ({ query }) => {
  try {
    const page = Number(query.page) || 1;
    const { newsletters, total } = await fetchNewsletters(page);

    return {
      props: {
        newsletters,
        total: total || newsletters.length,
        currentPage: page
      }
    };
  } catch (error) {
    logger.error('Failed to fetch newsletters:', { error });
    return {
      props: {
        newsletters: [],
        total: 0,
        currentPage: 1,
        error: error instanceof Error ? error.message : 'Failed to load newsletters'
      }
    };
  }
}; 