'use client';

import { useMemo } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import DiamondIcon from '@mui/icons-material/Diamond';

import type { NotionMovie } from '@/types/notion';
import type { SelectionById } from '@/lib/selection';

type Props = {
  title: string;
  movies: NotionMovie[];
  selection: SelectionById;
  onToggle: (id: string) => void;
  onSetAll: (ids: string[], value: boolean) => void;
};

function formatWatchDate(date: string | null): string {
  if (!date) return 'No date';
  try {
    return new Date(date).toLocaleDateString();
  } catch {
    return 'No date';
  }
}

export default function SelectableMovieList({ title, movies, selection, onToggle, onSetAll }: Props) {
  const ids = useMemo(() => movies.map((m) => m.id).filter(Boolean), [movies]);
  const selectedCount = useMemo(
    () => ids.reduce((acc, id) => acc + (selection[id] === false ? 0 : 1), 0),
    [ids, selection]
  );

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1.5 }}
      >
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Selected {selectedCount} / {movies.length}
          </Typography>
        </Box>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button size="small" variant="text" onClick={() => onSetAll(ids, true)} disabled={movies.length === 0}>
            Select all
          </Button>
          <Button size="small" variant="text" onClick={() => onSetAll(ids, false)} disabled={movies.length === 0}>
            Clear all
          </Button>
        </Stack>
      </Stack>

      <Divider sx={{ mb: 1.5 }} />

      <List dense disablePadding>
        {movies.map((movie) => {
          const id = movie.id;
          const isSelected = id ? selection[id] !== false : false;
          const primary = (
            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
              <Typography component="span" sx={{ fontWeight: 600 }}>
                {movie.title || 'Untitled'}
              </Typography>
              {movie.top && <Chip size="small" icon={<StarIcon />} label="Top" color="primary" variant="outlined" />}
              {movie.hiddenGem && (
                <Chip size="small" icon={<DiamondIcon />} label="Hidden gem" color="secondary" variant="outlined" />
              )}
            </Stack>
          );

          const secondary = (
            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 0.25 }}>
              <Typography variant="caption" color="text.secondary">
                {formatWatchDate(movie.watchDate)}
              </Typography>
              {movie.aurelRating && (
                <Typography variant="caption" sx={{ color: 'primary.main' }}>
                  Aurel: {movie.aurelRating}
                </Typography>
              )}
              {movie.nadineRating && (
                <Typography variant="caption" sx={{ color: 'secondary.main' }}>
                  Nadine: {movie.nadineRating}
                </Typography>
              )}
            </Stack>
          );

          return (
            <ListItem key={movie.id} disablePadding sx={{ borderRadius: 1, mb: 0.5, overflow: 'hidden' }}>
              <ListItemButton onClick={() => onToggle(id)} disabled={!id}>
                <Checkbox
                  edge="start"
                  checked={isSelected}
                  tabIndex={-1}
                  disableRipple
                  inputProps={{ 'aria-label': `select ${movie.title || 'movie'}` }}
                />
                <ListItemText primary={primary} secondary={secondary} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
}

