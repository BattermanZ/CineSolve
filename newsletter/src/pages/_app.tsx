import type { AppProps } from 'next/app'
import { useEffect } from 'react'
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material'
import { logger } from '@/lib/logger'

const theme = createTheme({
  typography: {
    fontFamily: '"Inter", system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
    h1: { fontWeight: 900, letterSpacing: '-0.02em' },
    h2: { fontWeight: 800, letterSpacing: '-0.02em' },
    h3: { fontWeight: 800, letterSpacing: '-0.01em' },
    h4: { fontWeight: 900, letterSpacing: '-0.02em' },
  },
  palette: {
    primary: {
      main: '#0f766e', // teal 700
      light: '#14b8a6', // teal 500
      dark: '#115e59', // teal 800
    },
    secondary: {
      main: '#4f46e5', // indigo 600
      light: '#818cf8', // indigo 400
      dark: '#3730a3', // indigo 800
    },
    background: {
      default: '#f8fafc',
    },
    text: {
      primary: '#0f172a',
      secondary: '#475569',
    },
  },
  shape: {
    borderRadius: 16,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          minHeight: '100vh',
          background:
            'radial-gradient(900px circle at 10% 10%, rgba(20,184,166,0.16), transparent 60%), radial-gradient(900px circle at 90% 0%, rgba(79,70,229,0.16), transparent 55%), linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 700,
          borderRadius: 14,
          '&.Mui-disabled': {
            color: 'rgba(15, 23, 42, 0.35)',
          },
        },
        containedPrimary: {
          color: '#ffffff',
          backgroundImage: 'linear-gradient(135deg, #0f766e 0%, #4f46e5 100%)',
          '&:hover': {
            color: '#ffffff',
            backgroundImage: 'linear-gradient(135deg, #115e59 0%, #3730a3 100%)',
          },
          '&.Mui-disabled': {
            color: 'rgba(255, 255, 255, 0.70)',
            backgroundImage: 'none',
            backgroundColor: 'rgba(15, 23, 42, 0.22)',
          },
        },
        containedSecondary: {
          color: '#ffffff',
          '&.Mui-disabled': {
            color: 'rgba(255, 255, 255, 0.70)',
            backgroundColor: 'rgba(15, 23, 42, 0.22)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 20,
          border: '1px solid rgba(15, 23, 42, 0.08)',
          backgroundColor: 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 12px 30px rgba(15, 23, 42, 0.08)',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(248, 250, 252, 0.72)',
          backdropFilter: 'blur(10px)',
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          textTransform: 'none',
          fontWeight: 700,
          borderColor: 'rgba(15, 23, 42, 0.10)',
          '&.Mui-selected': {
            color: '#0f172a',
            borderColor: 'rgba(15, 23, 42, 0.18)',
            backgroundColor: 'rgba(255, 255, 255, 0.85)',
          },
          '&.Mui-selected:hover': {
            backgroundColor: 'rgba(255, 255, 255, 0.92)',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 999,
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: 'rgba(15, 23, 42, 0.10)',
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
      },
    },
  },
})

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => {
    logger.info('Application started')
  }, [])

  return <ThemeProvider theme={theme}>
    <CssBaseline />
    <Component {...pageProps} />
  </ThemeProvider>
} 
