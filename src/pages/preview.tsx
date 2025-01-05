import { useEffect, useState } from 'react';
import { Container, Typography, Paper, Box, CircularProgress } from '@mui/material';
import { useRouter } from 'next/router';
import Image from 'next/image';
import { NotionMovie } from '@/types/notion';

export default function Preview() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [introduction, setIntroduction] = useState('');
  const [movies, setMovies] = useState<NotionMovie[]>([]);

  useEffect(() => {
    const intro = localStorage.getItem('newsletterIntroduction');
    const moviesData = localStorage.getItem('newsletterMovies');
    if (intro) setIntroduction(intro);
    if (moviesData) setMovies(JSON.parse(moviesData));
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Paper sx={{ p: 4, mb: 4 }}>
        <Typography variant="h2" component="h1" gutterBottom sx={{ color: '#1976d2' }}>
          CineSolve Newsletter
        </Typography>
        
        <Box sx={{ my: 4 }}>
          <div dangerouslySetInnerHTML={{ __html: introduction }} />
        </Box>

        {movies.map((movie, index) => (
          <Paper key={index} sx={{ p: 3, mb: 3, bgcolor: '#f5f5f5' }}>
            <Box sx={{ display: 'flex', gap: 3 }}>
              {movie.imageUrl && (
                <Box sx={{ 
                  position: 'relative', 
                  width: 120, 
                  height: 180, 
                  flexShrink: 0,
                  borderRadius: 1,
                  overflow: 'hidden',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                }}>
                  <Image
                    src={movie.imageUrl}
                    alt={movie.title || 'Movie poster'}
                    fill
                    style={{ objectFit: 'cover' }}
                  />
                </Box>
              )}
              
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Typography variant="h5" sx={{ color: '#2c3e50' }}>
                    {movie.title}
                  </Typography>
                  <Typography 
                    variant="body2" 
                    sx={{ 
                      bgcolor: movie.type === 'Movie' ? 'primary.main' : 'secondary.main',
                      color: 'white',
                      px: 1,
                      py: 0.5,
                      borderRadius: 1,
                      fontSize: '0.75rem'
                    }}
                  >
                    {movie.type}
                  </Typography>
                </Box>
                
                {movie.director && (
                  <Typography variant="subtitle1" sx={{ mb: 2, color: '#34495e' }}>
                    Directed by {movie.director}
                  </Typography>
                )}

                {movie.synopsis && (
                  <Typography variant="body1" sx={{ mb: 2 }}>
                    {movie.synopsis}
                  </Typography>
                )}
                
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                  {movie.aurelRating && (
                    <Paper sx={{ px: 2, py: 1, bgcolor: '#e3f2fd', color: '#1565c0' }}>
                      Aurel: {movie.aurelRating}
                    </Paper>
                  )}
                  {movie.nadineRating && (
                    <Paper sx={{ px: 2, py: 1, bgcolor: '#fce4ec', color: '#c2185b' }}>
                      Nadine: {movie.nadineRating}
                    </Paper>
                  )}
                </Box>

                {movie.genre.length > 0 && (
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
                    {movie.genre.map((g, i) => (
                      <Paper 
                        key={i} 
                        sx={{ 
                          px: 1.5, 
                          py: 0.5, 
                          bgcolor: 'rgba(0,0,0,0.04)', 
                          color: 'text.secondary',
                          fontSize: '0.875rem'
                        }}
                      >
                        {g}
                      </Paper>
                    ))}
                  </Box>
                )}
              </Box>
            </Box>
          </Paper>
        ))}
      </Paper>
    </Container>
  );
} 