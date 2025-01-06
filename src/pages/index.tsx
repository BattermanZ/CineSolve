import { useState } from 'react';
import { Container, Typography, Button, Box, Paper, TextField, List, ListItem, ListItemText, Divider } from '@mui/material';
import PreviewIcon from '@mui/icons-material/Preview';
import SendIcon from '@mui/icons-material/Send';
import SearchIcon from '@mui/icons-material/Search';
import RichTextEditor from '@/components/RichTextEditor';
import { getDatabaseProperties } from '@/lib/notion';
import { logger } from '@/lib/logger';
import { NotionMovie } from '@/types/notion';

interface HomeProps {
  movies: NotionMovie[];
  categories?: {
    cinema: NotionMovie[];
    movies: NotionMovie[];
    tvShows: NotionMovie[];
  };
}

export default function Home({ movies }: HomeProps) {
  const [introduction, setIntroduction] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [fetchedData, setFetchedData] = useState<HomeProps | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFetch = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/fetch-content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fromDate }),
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
    localStorage.setItem('newsletterIntroduction', introduction);
    localStorage.setItem('newsletterMovies', JSON.stringify(fetchedData.movies));
    window.open('/preview', '_blank');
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
    <Container maxWidth="md" sx={{ py: 4 }}>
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

        <Box sx={{ mb: 4, display: 'flex', gap: 2, alignItems: 'flex-start' }}>
          <TextField
            type="date"
            label="From Date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ flexGrow: 1 }}
          />
          <Button
            variant="contained"
            startIcon={<SearchIcon />}
            onClick={handleFetch}
            disabled={loading || !fromDate}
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

        <Box sx={{ mb: 4 }}>
          <Typography 
            variant="h5" 
            component="h2" 
            gutterBottom 
            sx={{ 
              color: '#2c3e50',
              fontWeight: 500
            }}
          >
            Newsletter Introduction
          </Typography>
          <RichTextEditor
            value={introduction}
            onChange={setIntroduction}
          />
        </Box>

        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            startIcon={<PreviewIcon />}
            onClick={handlePreview}
            disabled={!fetchedData}
            sx={{ 
              borderColor: '#1976d2',
              color: '#1976d2',
              '&:hover': {
                borderColor: '#1565c0',
                backgroundColor: '#e3f2fd',
              }
            }}
          >
            Preview
          </Button>
          <Button
            variant="contained"
            startIcon={<SendIcon />}
            onClick={handleSend}
            disabled={!fetchedData}
            sx={{ 
              bgcolor: '#1976d2',
              '&:hover': {
                bgcolor: '#1565c0',
              }
            }}
          >
            Send Newsletter
          </Button>
        </Box>
      </Paper>
    </Container>
  );
} 