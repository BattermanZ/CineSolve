import { useState, useMemo } from 'react';
import { NotionMovie } from '@/types/notion';
import { Box, TextField, Autocomplete, List, ListItem, ListItemText, Typography, Paper, Chip, IconButton, Select, MenuItem, FormControl, InputLabel, ToggleButtonGroup, ToggleButton } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DeleteIcon from '@mui/icons-material/Delete';
import DiamondIcon from '@mui/icons-material/Diamond';
import StarIcon from '@mui/icons-material/Star';
import LocalMoviesIcon from '@mui/icons-material/LocalMovies';
import { format } from 'date-fns';

interface MovieSelectorProps {
  movies: NotionMovie[];
  selectedMovies: NotionMovie[];
  onSelectionChange: (movies: NotionMovie[]) => void;
}

type SortOption = 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc' | 'rating-desc';
type FilterOption = 'all' | 'top-pick' | 'hidden-gem' | 'movies' | 'tv-shows';

export default function MovieSelector({ movies, selectedMovies, onSelectionChange }: MovieSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');
  const [filter, setFilter] = useState<FilterOption>('all');

  // Filter and sort movies based on selected options
  const filteredAndSortedMovies = useMemo(() => {
    let filtered = [...movies];
    
    // Apply filter
    switch (filter) {
      case 'top-pick':
        filtered = filtered.filter(m => m.top);
        break;
      case 'hidden-gem':
        filtered = filtered.filter(m => m.hiddenGem);
        break;
      case 'movies':
        filtered = filtered.filter(m => m.type === 'Movie');
        break;
      case 'tv-shows':
        filtered = filtered.filter(m => m.type === 'TV Series');
        break;
    }

    // Sort filtered results
    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'date-desc':
          return new Date(b.watchDate || 0).getTime() - new Date(a.watchDate || 0).getTime();
        case 'date-asc':
          return new Date(a.watchDate || 0).getTime() - new Date(b.watchDate || 0).getTime();
        case 'title-asc':
          return (a.title || '').localeCompare(b.title || '');
        case 'title-desc':
          return (b.title || '').localeCompare(a.title || '');
        case 'rating-desc':
          const ratingA = a.aurelRating?.match(/🌕/g)?.length || 0;
          const ratingB = b.aurelRating?.match(/🌕/g)?.length || 0;
          return ratingB - ratingA;
        default:
          return 0;
      }
    });
  }, [movies, sortBy, filter]);

  // Group movies by type for the selected movies list
  const groupedSelectedMovies = useMemo(() => {
    return {
      cinema: selectedMovies.filter(m => m.type === 'Movie' && m.watchedInCinema),
      movies: selectedMovies.filter(m => m.type === 'Movie' && !m.watchedInCinema),
      tvShows: selectedMovies.filter(m => m.type === 'TV Series')
    };
  }, [selectedMovies]);

  const handleMovieSelect = (movie: NotionMovie | null) => {
    if (!movie) return;
    
    if (!selectedMovies.find(m => m.id === movie.id)) {
      onSelectionChange([...selectedMovies, movie]);
    }
    setSearchQuery('');
  };

  const handleMovieRemove = (movieId: string) => {
    onSelectionChange(selectedMovies.filter(m => m.id !== movieId));
  };

  const formatDate = (date: string | null) => {
    if (!date) return '';
    return format(new Date(date), 'dd/MM/yyyy');
  };

  return (
    <Box>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">
            Search Movies & TV Shows ({filteredAndSortedMovies.length} total)
          </Typography>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Sort by</InputLabel>
            <Select
              value={sortBy}
              label="Sort by"
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <MenuItem value="date-desc">Newest First</MenuItem>
              <MenuItem value="date-asc">Oldest First</MenuItem>
              <MenuItem value="title-asc">Title A-Z</MenuItem>
              <MenuItem value="title-desc">Title Z-A</MenuItem>
              <MenuItem value="rating-desc">Highest Rating</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <Box sx={{ mb: 2 }}>
          <ToggleButtonGroup
            value={filter}
            exclusive
            onChange={(_, newFilter) => setFilter(newFilter || 'all')}
            size="small"
            aria-label="movie filter"
          >
            <ToggleButton value="all">
              All
            </ToggleButton>
            <ToggleButton value="movies">
              Movies
            </ToggleButton>
            <ToggleButton value="tv-shows">
              TV Shows
            </ToggleButton>
            <ToggleButton value="top-pick">
              <StarIcon sx={{ mr: 1 }} />
              Top Picks
            </ToggleButton>
            <ToggleButton value="hidden-gem">
              <DiamondIcon sx={{ mr: 1 }} />
              Hidden Gems
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
        
        <Autocomplete
          options={filteredAndSortedMovies}
          getOptionLabel={(movie) => movie.title || ''}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Search by title"
              variant="outlined"
              placeholder="Start typing to search..."
              InputProps={{
                ...params.InputProps,
                startAdornment: <SearchIcon color="action" sx={{ mr: 1 }} />
              }}
            />
          )}
          renderOption={(props, movie) => (
            <ListItem {...props}>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ flex: 1 }}>
                      <span>{movie.title}</span>
                      {movie.hiddenGem && (
                        <Chip
                          icon={<DiamondIcon />}
                          label="Hidden Gem"
                          size="small"
                          color="secondary"
                          sx={{ ml: 1 }}
                        />
                      )}
                      {movie.top && (
                        <Chip
                          icon={<StarIcon />}
                          label="Top Pick"
                          size="small"
                          color="primary"
                          sx={{ ml: 1 }}
                        />
                      )}
                    </Box>
                    {movie.watchedInCinema && (
                      <Chip
                        icon={<LocalMoviesIcon />}
                        label="Cinema"
                        size="small"
                        color="info"
                      />
                    )}
                  </Box>
                }
                secondary={
                  <Box sx={{ mt: 0.5 }}>
                    {movie.type} • {formatDate(movie.watchDate)}
                    {movie.aurelRating && ` • ${movie.aurelRating}`}
                  </Box>
                }
              />
            </ListItem>
          )}
          value={null}
          onChange={(_, newValue) => handleMovieSelect(newValue)}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          blurOnSelect
          clearOnBlur
          selectOnFocus
        />
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Selected Movies ({selectedMovies.length})
        </Typography>

        {/* Cinema Movies */}
        {groupedSelectedMovies.cinema.length > 0 && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" sx={{ color: '#2c3e50', mb: 1 }}>
              🎬 Seen in Cinema ({groupedSelectedMovies.cinema.length})
            </Typography>
            <List dense>
              {groupedSelectedMovies.cinema.map((movie) => (
                <ListItem
                  key={movie.id}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      aria-label="delete"
                      onClick={() => handleMovieRemove(movie.id)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={movie.title}
                    secondary={formatDate(movie.watchDate)}
                  />
                </ListItem>
              ))}
            </List>
          </Box>
        )}

        {/* Other Movies */}
        {groupedSelectedMovies.movies.length > 0 && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" sx={{ color: '#2c3e50', mb: 1 }}>
              Movies ({groupedSelectedMovies.movies.length})
            </Typography>
            <List dense>
              {groupedSelectedMovies.movies.map((movie) => (
                <ListItem
                  key={movie.id}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      aria-label="delete"
                      onClick={() => handleMovieRemove(movie.id)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={movie.title}
                    secondary={formatDate(movie.watchDate)}
                  />
                </ListItem>
              ))}
            </List>
          </Box>
        )}

        {/* TV Shows */}
        {groupedSelectedMovies.tvShows.length > 0 && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" sx={{ color: '#2c3e50', mb: 1 }}>
              TV Series ({groupedSelectedMovies.tvShows.length})
            </Typography>
            <List dense>
              {groupedSelectedMovies.tvShows.map((movie) => (
                <ListItem
                  key={movie.id}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      aria-label="delete"
                      onClick={() => handleMovieRemove(movie.id)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={movie.title}
                    secondary={formatDate(movie.watchDate)}
                  />
                </ListItem>
              ))}
            </List>
          </Box>
        )}

        {selectedMovies.length === 0 && (
          <Typography color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
            No movies selected yet. Use the search bar above to add movies.
          </Typography>
        )}
      </Paper>
    </Box>
  );
} 