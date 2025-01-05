import { useState } from 'react';
import { Container, Typography, Button, Box, Paper } from '@mui/material';
import PreviewIcon from '@mui/icons-material/Preview';
import SendIcon from '@mui/icons-material/Send';
import RichTextEditor from '@/components/RichTextEditor';
import { getDatabaseProperties } from '@/lib/notion';
import { logger } from '@/lib/logger';
import { NotionMovie } from '@/types/notion';
import { GetServerSideProps } from 'next';

interface HomeProps {
  movies: NotionMovie[];
  total: number;
}

export default function Home({ movies, total }: HomeProps) {
  const [introduction, setIntroduction] = useState('');

  const handlePreview = () => {
    localStorage.setItem('newsletterIntroduction', introduction);
    localStorage.setItem('newsletterMovies', JSON.stringify(movies));
    window.open('/preview', '_blank');
  };

  const handleSend = async () => {
    try {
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
        throw new Error('Failed to send newsletter');
      }

      logger.info('Newsletter sent successfully');
    } catch (error) {
      logger.error('Failed to send newsletter', { error });
    }
  };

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

        <Typography 
          variant="h6" 
          sx={{ 
            color: '#666',
            mb: 4
          }}
        >
          Found {total} rated movies
        </Typography>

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

export const getServerSideProps: GetServerSideProps = async () => {
  try {
    const data = await getDatabaseProperties();
    return {
      props: data,
    };
  } catch (error) {
    console.error('Error fetching movies:', error);
    return {
      props: {
        total: 0,
        movies: [],
      },
    };
  }
}; 