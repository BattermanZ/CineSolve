import { useState } from 'react';
import Head from 'next/head';
import { Container, Typography, Button, Box, Paper, TextField, List, ListItem, ListItemText, Divider } from '@mui/material';
import PreviewIcon from '@mui/icons-material/Preview';
import SendIcon from '@mui/icons-material/Send';
import SearchIcon from '@mui/icons-material/Search';
import RichTextEditor from '@/components/RichTextEditor';
import { getDatabaseProperties } from '@/lib/notion';
import { logger } from '@/lib/logger';
import { NotionMovie } from '@/types/notion';
import ArchiveIcon from '@mui/icons-material/Archive';
import Link from 'next/link';

interface HomeProps {
  movies: NotionMovie[];
  categories?: {
    cinema: NotionMovie[];
    movies: NotionMovie[];
    tvShows: NotionMovie[];
  };
}

export default function Home({ movies }: HomeProps) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [dateError, setDateError] = useState('');
  const [introduction, setIntroduction] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchedData, setFetchedData] = useState<HomeProps | null>(null);
  const [subject, setSubject] = useState('');

  const validateDates = () => {
    if (!fromDate) {
      setDateError('From date is required');
      return false;
    }
    if (toDate && new Date(toDate) < new Date(fromDate)) {
      setDateError('To date must be after from date');
      return false;
    }
    setDateError('');
    return true;
  };

  const handleFetch = async () => {
    if (!validateDates()) return;

    try {
      setLoading(true);
      const response = await fetch('/api/fetch-content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
        },
        body: JSON.stringify({ fromDate, toDate }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch content');
      }

      const data = await response.json();
      setFetchedData(data);
    } catch (error) {
      logger.error('Failed to fetch content', { error });
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = () => {
    if (!fetchedData) return;
    localStorage.setItem('previewData', JSON.stringify({
      introduction,
      movies: fetchedData.movies,
      subject: `CineSolve - ${subject}`
    }));
    window.location.href = '/preview';
  };

  const handleSend = async () => {
    if (!fetchedData) return;
    try {
      const response = await fetch('/api/send-newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          introduction,
          movies: fetchedData.movies,
          subject: `CineSolve - ${subject}`
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to send newsletter');
      }

      logger.info('Newsletter sent successfully');
    } catch (error) {
      logger.error('Failed to send newsletter', { error });
    }
  };

  const renderMovieList = (movies: NotionMovie[]) => (
    <List dense>
      {movies.map((movie) => (
        <ListItem key={movie.id}>
          <ListItemText
            primary={movie.title}
            secondary={movie.watchDate}
            sx={{ 
              '& .MuiListItemText-primary': { 
                fontWeight: 500,
                color: '#2c3e50'
              },
              '& .MuiListItemText-secondary': {
                color: '#666'
              }
            }}
          />
        </ListItem>
      ))}
    </List>
  );

  return (
    <>
      <Head>
        <title>Send Newsletter</title>
      </Head>
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h4" component="h1">
            Send Newsletter
          </Typography>
          <Link href="/archive" passHref>
            <Button
              variant="contained"
              color="primary"
              startIcon={<ArchiveIcon />}
            >
              View Archive
            </Button>
          </Link>
        </Box>
        <Paper sx={{ p: 4, mb: 4 }}>
          <Typography 
            variant="h2" 
            component="h1" 
            gutterBottom 
            sx={{ 
              color: '#1976d2',
              fontWeight: 'bold',
              mb: 3
            }}
          >
            CineSolve
          </Typography>

          <Box sx={{ mb: 4, display: 'flex', gap: 2, alignItems: 'flex-start', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', gap: 2, width: '100%', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', gap: 2, width: '100%' }}>
                <TextField
                  type="date"
                  label="From Date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setDateError('');
                  }}
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  error={!!dateError && !fromDate}
                />
                <TextField
                  type="date"
                  label="To Date (optional)"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setDateError('');
                  }}
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  error={!!dateError && toDate && new Date(toDate) < new Date(fromDate)}
                />
              </Box>
              {dateError && (
                <Typography color="error" variant="caption" sx={{ pl: 1 }}>
                  {dateError}
                </Typography>
              )}
            </Box>

            <Button
              variant="contained"
              startIcon={<SearchIcon />}
              onClick={handleFetch}
              disabled={loading || !fromDate || !!dateError}
              sx={{ 
                bgcolor: '#1976d2',
                '&:hover': {
                  bgcolor: '#1565c0',
                }
              }}
            >
              Fetch Content
            </Button>
          </Box>

          {fetchedData && fetchedData.categories && (
            <Box sx={{ mb: 4 }}>
              <Box sx={{ mb: 4 }}>
                <Typography variant="h6" sx={{ color: '#2c3e50', mb: 2 }}>
                  Newsletter Subject
                </Typography>
                <TextField
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Enter newsletter subject"
                  helperText="'CineSolve - ' will be automatically added before your subject"
                  fullWidth
                  sx={{ mb: 4 }}
                />

                <Typography variant="h6" sx={{ color: '#2c3e50', mb: 2 }}>
                  Newsletter Introduction
                </Typography>
                <RichTextEditor value={introduction} onChange={setIntroduction} />
              </Box>

              <Box sx={{ display: 'flex', justifyContent: 'center', mb: 4 }}>
                <Button
                  variant="contained"
                  startIcon={<PreviewIcon />}
                  onClick={handlePreview}
                  disabled={!fetchedData || !subject.trim()}
                  sx={{ 
                    bgcolor: '#1976d2',
                    '&:hover': {
                      bgcolor: '#1565c0',
                    }
                  }}
                >
                  Preview Newsletter
                </Button>
              </Box>

              {fetchedData.categories.cinema.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" sx={{ color: '#2c3e50', mb: 1 }}>
                    🎬 Seen in Cinema ({fetchedData.categories.cinema.length})
                  </Typography>
                  {renderMovieList(fetchedData.categories.cinema)}
                  <Divider sx={{ mt: 2 }} />
                </Box>
              )}

              {fetchedData.categories.movies.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" sx={{ color: '#2c3e50', mb: 1 }}>
                    Movies ({fetchedData.categories.movies.length})
                  </Typography>
                  {renderMovieList(fetchedData.categories.movies)}
                  <Divider sx={{ mt: 2 }} />
                </Box>
              )}

              {fetchedData.categories.tvShows.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" sx={{ color: '#2c3e50', mb: 1 }}>
                    TV Series ({fetchedData.categories.tvShows.length})
                  </Typography>
                  {renderMovieList(fetchedData.categories.tvShows)}
                </Box>
              )}
            </Box>
          )}
        </Paper>
      </Container>
    </>
  );
} 