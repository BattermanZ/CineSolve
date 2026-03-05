import { useCallback, useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import type { GetServerSideProps } from 'next';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import PreviewIcon from '@mui/icons-material/Preview';
import SendIcon from '@mui/icons-material/Send';
import SearchIcon from '@mui/icons-material/Search';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import RichTextEditor from '@/components/RichTextEditor';
import MovieSelector from '@/components/MovieSelector';
import SelectableMovieList from '@/components/SelectableMovieList';
import { logger } from '@/lib/logger';
import { NotionMovie } from '@/types/notion';
import ArchiveIcon from '@mui/icons-material/Archive';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import Link from 'next/link';
import RefreshIcon from '@mui/icons-material/Refresh';
import LogoutIcon from '@mui/icons-material/Logout';
import { formatDistanceToNow } from 'date-fns';
import {
  getSelectedMovies,
  markSeen,
  mergeAutoSelection,
  pruneSelection,
  setMany,
  toggleSelection,
  type SeenById,
  type SelectionById,
} from '@/lib/selection';
import { requirePageAuth } from '@/lib/page-auth';

interface HomeProps {
  movies?: NotionMovie[];
  categories?: {
    cinema: NotionMovie[];
    movies: NotionMovie[];
    tvShows: NotionMovie[];
  };
}

type SelectionMode = 'date' | 'manual';

const SELECTION_PRUNE_AFTER_FETCHES = 10;

type DraftStatus =
  | { state: 'empty' }
  | { state: 'saved'; updatedAt?: string };

export default function Home({ movies }: HomeProps) {
  const initialMovies = movies ?? [];
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('date');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [dateError, setDateError] = useState('');
  const [introduction, setIntroduction] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchedData, setFetchedData] = useState<HomeProps | null>(null);
  const [subject, setSubject] = useState('');
  const [selectedMovies, setSelectedMovies] = useState<NotionMovie[]>([]);
  const [allMovies, setAllMovies] = useState<NotionMovie[]>(initialMovies);
  const [dateSelection, setDateSelection] = useState<SelectionById>({});
  const [dateSeen, setDateSeen] = useState<SeenById>({});
  const [fetchSeq, setFetchSeq] = useState(0);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<DraftStatus>({ state: 'empty' });

  const fetchedMovies = useMemo(() => fetchedData?.movies ?? [], [fetchedData]);
  const selectedFetchedMovies = useMemo(
    () => getSelectedMovies(fetchedMovies, dateSelection),
    [fetchedMovies, dateSelection]
  );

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
      setFetchError(null);
      const nextSeq = fetchSeq + 1;
      setFetchSeq(nextSeq);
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
      const fetched = (data.movies ?? []) as NotionMovie[];
      const mergedSelection = mergeAutoSelection(dateSelection, fetched);
      const mergedSeen = markSeen(dateSeen, nextSeq, fetched);
      const pruned = pruneSelection(mergedSelection, mergedSeen, nextSeq, SELECTION_PRUNE_AFTER_FETCHES);
      setDateSelection(pruned.selection);
      setDateSeen(pruned.seen);
    } catch (error) {
      logger.error('Failed to fetch content', { error });
      setFetchError(error instanceof Error ? error.message : 'Failed to fetch content');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadAllMovies = async () => {
    try {
      setLoading(true);
      setFetchError(null);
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
      setFetchError(error instanceof Error ? error.message : 'Failed to fetch content');
    } finally {
      setLoading(false);
    }
  };

  const moviesForNewsletter = selectionMode === 'date' ? selectedFetchedMovies : selectedMovies;
  const canProceed = moviesForNewsletter.length > 0;

  const refreshDraftStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/draft', { method: 'GET' });
      if (response.status === 404) {
        setDraftStatus({ state: 'empty' });
        return;
      }
      if (!response.ok) {
        setDraftStatus({ state: 'empty' });
        return;
      }

      const draft = await response.json();
      const updatedAt = typeof draft?.updatedAt === 'string' ? draft.updatedAt : undefined;
      setDraftStatus({ state: 'saved', updatedAt });
    } catch {
      setDraftStatus({ state: 'empty' });
    }
  }, []);

  useEffect(() => {
    void refreshDraftStatus();
  }, [refreshDraftStatus]);

  const handleSaveDraft = async () => {
    if (!subject.trim() || !canProceed) return;

    try {
      setDraftBusy(true);
      setDraftNotice(null);
      setDraftError(null);

      const response = await fetch('/api/draft', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subject: subject.trim(),
          introduction,
          movies: moviesForNewsletter,
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(body || 'Failed to save draft');
      }

      const draft = await response.json().catch(() => null);
      const updatedAt = typeof draft?.updatedAt === 'string' ? draft.updatedAt : undefined;
      setDraftStatus({ state: 'saved', updatedAt });
      setDraftNotice('Draft saved.');
    } catch (error) {
      logger.error('Failed to save draft', { error });
      setDraftError(error instanceof Error ? error.message : 'Failed to save draft');
    } finally {
      setDraftBusy(false);
    }
  };

  const handleLoadDraft = async () => {
    try {
      setDraftBusy(true);
      setDraftNotice(null);
      setDraftError(null);

      const response = await fetch('/api/draft', { method: 'GET' });
      if (response.status === 404) {
        setDraftNotice('No saved draft found.');
        setDraftStatus({ state: 'empty' });
        return;
      }
      if (!response.ok) {
        const body = await response.text();
        throw new Error(body || 'Failed to load draft');
      }

      const draft = await response.json();
      const draftMovies = (draft?.movies ?? []) as NotionMovie[];

      setSelectionMode('manual');
      setSubject((draft?.subject ?? '').toString());
      setIntroduction((draft?.introduction ?? '').toString());
      setSelectedMovies(draftMovies);

      if (allMovies.length === 0 && draftMovies.length > 0) {
        setAllMovies(draftMovies);
      }

      const updatedAt = typeof draft?.updatedAt === 'string' ? draft.updatedAt : undefined;
      setDraftStatus({ state: 'saved', updatedAt });
      setDraftNotice('Draft loaded.');
    } catch (error) {
      logger.error('Failed to load draft', { error });
      setDraftError(error instanceof Error ? error.message : 'Failed to load draft');
    } finally {
      setDraftBusy(false);
    }
  };

  const handlePreview = () => {
    const data = {
      introduction,
      movies: moviesForNewsletter,
      subject: `CineSolve - ${subject}`
    };
    
    localStorage.setItem('previewData', JSON.stringify(data));
    window.location.href = '/preview';
  };

  const handleSend = async () => {
    if (!canProceed) return;
    
    try {
      const response = await fetch('/api/send-newsletter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          introduction,
          movies: moviesForNewsletter,
          subject: `CineSolve - ${subject}`
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to send newsletter');
      }

      logger.info('Newsletter sent successfully');
      setDraftStatus({ state: 'empty' });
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
        <title>CineSolve Newsletter</title>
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
              <Link href="/archive" passHref>
                <Button
                  variant="contained"
                  startIcon={<ArchiveIcon />}
                  sx={{
                    backgroundImage: 'none',
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    '&:hover': { backgroundColor: 'rgba(255,255,255,0.20)' },
                  }}
                >
                  Archive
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
              Build tonight&apos;s newsletter
            </Typography>
            <Typography sx={{ color: 'rgba(255,255,255,0.86)', maxWidth: 720 }}>
              Fetch reviews from Notion, curate the selection, write a short intro, then preview or send.
            </Typography>
          </Stack>

          {loading ? <LinearProgress sx={{ mt: 3, backgroundColor: 'rgba(255,255,255,0.18)' }} /> : null}
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 4 } }}>
        <Stack spacing={{ xs: 2, sm: 3 }} sx={{ mt: { xs: -3, sm: -5 } }}>
          <Paper sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" gap={1.5} sx={{ mb: 2 }}>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 900, letterSpacing: -0.4 }}>
                  Builder
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Step 1: choose mode and pick items. Step 2: compose and send.
                </Typography>
              </Box>
              <Chip
                size="small"
                label={`${moviesForNewsletter.length} selected`}
                color={canProceed ? 'primary' : 'default'}
                variant={canProceed ? 'filled' : 'outlined'}
              />
              <Chip
                size="small"
                label={
                  draftStatus.state === 'saved'
                    ? `Draft: saved${draftStatus.updatedAt ? ` • ${formatDistanceToNow(new Date(draftStatus.updatedAt), { addSuffix: true })}` : ''}`
                    : 'Draft: empty'
                }
                variant="outlined"
                sx={{ fontWeight: 600 }}
              />
            </Stack>

            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
              Selection mode
            </Typography>
            <ToggleButtonGroup
              value={selectionMode}
              exclusive
              onChange={handleSelectionModeChange}
              aria-label="selection mode"
              sx={{ mb: 2, flexWrap: 'wrap' }}
            >
              <ToggleButton value="date" aria-label="date based">
                <CalendarMonthIcon sx={{ mr: 1 }} />
                Date based
              </ToggleButton>
              <ToggleButton value="manual" aria-label="manual selection">
                <FormatListBulletedIcon sx={{ mr: 1 }} />
                Manual
              </ToggleButton>
            </ToggleButtonGroup>

            {fetchError ? <Alert severity="error" sx={{ mb: 2 }}>{fetchError}</Alert> : null}

            {selectionMode === 'date' ? (
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    type="date"
                    label="From date"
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
                    label="To date (optional)"
                    value={toDate}
                    onChange={(e) => {
                      setToDate(e.target.value);
                      setDateError('');
                    }}
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                    error={Boolean(dateError) && Boolean(toDate) && new Date(toDate) < new Date(fromDate)}
                  />
                </Stack>
                {dateError && (
                  <Typography color="error" variant="caption" sx={{ pl: 1 }}>
                    {dateError}
                  </Typography>
                )}
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
                  <Button
                    variant="contained"
                    startIcon={<SearchIcon />}
                    onClick={handleFetch}
                    disabled={loading || !fromDate || !!dateError}
                  >
                    Fetch content
                  </Button>
                  {fetchedMovies.length ? (
                    <Typography variant="caption" color="text.secondary">
                      Selected {selectedFetchedMovies.length} / {fetchedMovies.length}
                    </Typography>
                  ) : null}
                </Stack>

                {/* Display fetched movies in date mode */}
                {fetchedData && fetchedData.movies && (
                  <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mt: 1 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                      <Typography variant="h6">Fetched content</Typography>
                      <Chip size="small" label={`${selectedFetchedMovies.length} selected`} />
                    </Stack>
                    
                    {/* Cinema Movies */}
                    {fetchedData.categories?.cinema.length ? (
                      <Box sx={{ mb: 3 }}>
                        <SelectableMovieList
                          title={`Seen in cinema (${fetchedData.categories.cinema.length})`}
                          movies={fetchedData.categories.cinema}
                          selection={dateSelection}
                          onToggle={(id) => setDateSelection((prev) => toggleSelection(prev, id))}
                          onSetAll={(ids, value) => setDateSelection((prev) => setMany(prev, ids, value))}
                        />
                      </Box>
                    ) : null}

                    {/* Other Movies */}
                    {fetchedData.categories?.movies.length ? (
                      <Box sx={{ mb: 3 }}>
                        <SelectableMovieList
                          title={`Movies (${fetchedData.categories.movies.length})`}
                          movies={fetchedData.categories.movies}
                          selection={dateSelection}
                          onToggle={(id) => setDateSelection((prev) => toggleSelection(prev, id))}
                          onSetAll={(ids, value) => setDateSelection((prev) => setMany(prev, ids, value))}
                        />
                      </Box>
                    ) : null}

                    {/* TV Shows */}
                    {fetchedData.categories?.tvShows.length ? (
                      <Box sx={{ mb: 3 }}>
                        <SelectableMovieList
                          title={`TV series (${fetchedData.categories.tvShows.length})`}
                          movies={fetchedData.categories.tvShows}
                          selection={dateSelection}
                          onToggle={(id) => setDateSelection((prev) => toggleSelection(prev, id))}
                          onSetAll={(ids, value) => setDateSelection((prev) => setMany(prev, ids, value))}
                        />
                      </Box>
                    ) : null}

                    {!fetchedData.movies.length && (
                      <Typography color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                        No content found for the selected date range
                      </Typography>
                    )}
                  </Paper>
                )}
              </Stack>
            ) : (
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
                  <Button
                    variant="contained"
                    onClick={handleLoadAllMovies}
                    disabled={loading}
                    startIcon={<RefreshIcon />}
                  >
                    Fetch all content
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    Use this to curate manually across the whole database.
                  </Typography>
                </Stack>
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
              </Stack>
            )}

            <Divider sx={{ my: 3 }} />

            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
              Compose
            </Typography>

            <Stack spacing={2}>
              <TextField
                label="Newsletter subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. January picks"
                helperText="“CineSolve - ” is added automatically."
                fullWidth
              />

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  Introduction
                </Typography>
                <RichTextEditor value={introduction} onChange={setIntroduction} />
              </Box>

              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} justifyContent="center">
                <Button
                  variant="outlined"
                  startIcon={<DownloadOutlinedIcon />}
                  onClick={handleLoadDraft}
                  disabled={draftBusy}
                >
                  Load draft
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<SaveOutlinedIcon />}
                  onClick={handleSaveDraft}
                  disabled={draftBusy || !subject.trim() || !canProceed}
                >
                  Save draft
                </Button>
              </Stack>

              {draftNotice || draftError ? (
                <Alert severity={draftError ? 'error' : 'success'} sx={{ maxWidth: 520, mx: 'auto' }}>
                  {draftError ?? draftNotice}
                </Alert>
              ) : null}

              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} justifyContent="center">
                <Button
                  variant="contained"
                  startIcon={<PreviewIcon />}
                  onClick={handlePreview}
                  disabled={!subject.trim() || !canProceed}
                >
                  Preview
                </Button>
                <Button
                  variant="contained"
                  startIcon={<SendIcon />}
                  onClick={handleSend}
                  disabled={!subject.trim() || !canProceed}
                  color="success"
                >
                  Send
                </Button>
              </Stack>
              {!canProceed ? (
                <Typography variant="caption" color="text.secondary" textAlign="center">
                  Select at least one item to preview or send.
                </Typography>
              ) : null}
            </Stack>
          </Paper>
        </Stack>
      </Container>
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
