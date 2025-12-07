import { useState } from 'react';
import Head from 'next/head';
import { Container, Typography, Button, Box, Paper, TextField, List, ListItem, ListItemText, ToggleButtonGroup, ToggleButton } from '@mui/material';
import PreviewIcon from '@mui/icons-material/Preview';
import SendIcon from '@mui/icons-material/Send';
import SearchIcon from '@mui/icons-material/Search';
import RichTextEditor from '@/components/RichTextEditor';
import MovieSelector from '@/components/MovieSelector';
import { logger } from '@/lib/logger';
import { NotionMovie } from '@/types/notion';
import ArchiveIcon from '@mui/icons-material/Archive';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import Link from 'next/link';
import RefreshIcon from '@mui/icons-material/Refresh';
import StarIcon from '@mui/icons-material/Star';
import DiamondIcon from '@mui/icons-material/Diamond';

interface HomeProps {
  movies?: NotionMovie[];
  categories?: {
    cinema: NotionMovie[];
    movies: NotionMovie[];
    tvShows: NotionMovie[];
  };
}

type SelectionMode = 'date' | 'manual';

export default function Home({ movies }: HomeProps) {
  const initialMovies = movies ?? [];
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('date');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [dateError, setDateError] = useState('');
  const [introduction, setIntroduction] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchedData, setFetchedData] = useState<HomeProps | null>(null);
  const [subject, setSubject] = useState('');
  const [selectedMovies, setSelectedMovies] = useState<NotionMovie[]>([]);
  const [allMovies, setAllMovies] = useState<NotionMovie[]>(initialMovies);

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

  const handleLoadAllMovies = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/fetch-content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch movies');
      }

      const data = await response.json();
      setAllMovies(data.movies || []);
    } catch (error) {
      logger.error('Failed to fetch all movies', { error });
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = () => {
    const data = {
      introduction,
      movies: selectionMode === 'date' ? fetchedData?.movies : selectedMovies,
      subject: `CineSolve - ${subject}`
    };
    
    localStorage.setItem('previewData', JSON.stringify(data));
    window.location.href = '/preview';
  };

  const handleSend = async () => {
    const movies = selectionMode === 'date' ? fetchedData?.movies : selectedMovies;
    if (!movies) return;
    
    try {
      const response = await fetch('/api/send-newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          introduction,
          movies,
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

  const handleSelectionModeChange = (
    event: React.MouseEvent<HTMLElement>,
    newMode: SelectionMode | null
  ) => {
    if (newMode !== null) {
      setSelectionMode(newMode);
    }
  };

  const renderMovieList = (movies: NotionMovie[]) => (
    <List dense>
      {movies.map((movie) => (
        <ListItem key={movie.id}>
          <ListItemText
            primary={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <span>{movie.title}</span>
                {movie.top && (
                  <StarIcon sx={{ color: '#2196f3', width: 18, height: 18 }} />
                )}
                {movie.hiddenGem && (
                  <DiamondIcon sx={{ color: '#9c27b0', width: 18, height: 18 }} />
                )}
              </Box>
            }
            secondary={
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: '#666' }}>
                    {movie.watchDate ? new Date(movie.watchDate).toLocaleDateString() : 'No date'}
                  </Typography>
                  {movie.aurelRating && (
                    <Typography variant="caption" sx={{ color: '#1976d2' }}>
                      Aurel: {movie.aurelRating}
                    </Typography>
                  )}
                  {movie.nadineRating && (
                    <Typography variant="caption" sx={{ color: '#e91e63' }}>
                      Nadine: {movie.nadineRating}
                    </Typography>
                  )}
                </Box>
              </Box>
            }
            sx={{ 
              '& .MuiListItemText-primary': { 
                fontWeight: 500,
                color: '#2c3e50'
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
          <Typography variant="h2" component="h1" gutterBottom sx={{ color: '#1976d2', fontWeight: 'bold', mb: 3 }}>
            CineSolve
          </Typography>

          <Box sx={{ mb: 4 }}>
            <Typography variant="h6" gutterBottom>
              Selection Mode
            </Typography>
            <ToggleButtonGroup
              value={selectionMode}
              exclusive
              onChange={handleSelectionModeChange}
              aria-label="selection mode"
              sx={{ mb: 3 }}
            >
              <ToggleButton value="date" aria-label="date based">
                <CalendarMonthIcon sx={{ mr: 1 }} />
                Date Based
              </ToggleButton>
              <ToggleButton value="manual" aria-label="manual selection">
                <FormatListBulletedIcon sx={{ mr: 1 }} />
                Manual Selection
              </ToggleButton>
            </ToggleButtonGroup>

            {selectionMode === 'date' ? (
              <Box sx={{ display: 'flex', gap: 2, flexDirection: 'column' }}>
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
                  error={Boolean(dateError) && Boolean(toDate) && new Date(toDate) < new Date(fromDate)}
                  />
                </Box>
                {dateError && (
                  <Typography color="error" variant="caption" sx={{ pl: 1 }}>
                    {dateError}
                  </Typography>
                )}
                <Button
                  variant="contained"
                  startIcon={<SearchIcon />}
                  onClick={handleFetch}
                  disabled={loading || !fromDate || !!dateError}
                >
                  Fetch Content
                </Button>

                {/* Display fetched movies in date mode */}
                {fetchedData && fetchedData.movies && (
                  <Paper sx={{ p: 3, mt: 2 }}>
                    <Typography variant="h6" gutterBottom>
                      Fetched Content ({fetchedData.movies.length} items)
                    </Typography>
                    
                    {/* Cinema Movies */}
                    {fetchedData.categories?.cinema.length ? (
                      <Box sx={{ mb: 3 }}>
                        <Typography variant="subtitle1" sx={{ color: '#2c3e50', mb: 1 }}>
                          🎬 Seen in Cinema ({fetchedData.categories.cinema.length})
                        </Typography>
                        {renderMovieList(fetchedData.categories.cinema)}
                      </Box>
                    ) : null}

                    {/* Other Movies */}
                    {fetchedData.categories?.movies.length ? (
                      <Box sx={{ mb: 3 }}>
                        <Typography variant="subtitle1" sx={{ color: '#2c3e50', mb: 1 }}>
                          Movies ({fetchedData.categories.movies.length})
                        </Typography>
                        {renderMovieList(fetchedData.categories.movies)}
                      </Box>
                    ) : null}

                    {/* TV Shows */}
                    {fetchedData.categories?.tvShows.length ? (
                      <Box sx={{ mb: 3 }}>
                        <Typography variant="subtitle1" sx={{ color: '#2c3e50', mb: 1 }}>
                          TV Series ({fetchedData.categories.tvShows.length})
                        </Typography>
                        {renderMovieList(fetchedData.categories.tvShows)}
                      </Box>
                    ) : null}

                    {!fetchedData.movies.length && (
                      <Typography color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                        No content found for the selected date range
                      </Typography>
                    )}
                  </Paper>
                )}
              </Box>
            ) : (
              <>
                <Box sx={{ mb: 3 }}>
                  <Button
                    variant="contained"
                    onClick={handleLoadAllMovies}
                    disabled={loading}
                    startIcon={<RefreshIcon />}
                    sx={{ ml: 2 }}
                  >
                    {loading ? 'Loading...' : 'Fetch All Content'}
                  </Button>
                </Box>
                {allMovies.length > 0 ? (
                  <MovieSelector
                    movies={allMovies}
                    selectedMovies={selectedMovies}
                    onSelectionChange={setSelectedMovies}
                  />
                ) : (
                  <Typography color="text.secondary" textAlign="center">
                    Click the button above to load all movies
                  </Typography>
                )}
              </>
            )}
          </Box>

          {((selectionMode === 'date' && fetchedData) || (selectionMode === 'manual' && selectedMovies.length > 0)) && (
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

              <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mt: 4 }}>
                <Button
                  variant="contained"
                  startIcon={<PreviewIcon />}
                  onClick={handlePreview}
                  disabled={!subject.trim()}
                >
                  Preview Newsletter
                </Button>
                <Button
                  variant="contained"
                  startIcon={<SendIcon />}
                  onClick={handleSend}
                  disabled={!subject.trim()}
                  color="success"
                >
                  Send Newsletter
                </Button>
              </Box>
            </Box>
          )}
        </Paper>
      </Container>
    </>
  );
} 
