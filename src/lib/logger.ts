type LogLevel = 'info' | 'warn' | 'error';

async function logToServer(level: LogLevel, message: string) {
  try {
    const response = await fetch('/api/log', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ level, message }),
    });

    if (!response.ok) {
      console.error('Failed to send log to server');
    }
  } catch (error) {
    console.error('Error sending log to server:', error);
  }
}

export const log = {
  error: (message: string, error?: any) => {
    const errorMessage = error ? `${message}: ${error.message || error}` : message;
    logToServer('error', errorMessage);
    if (process.env.NODE_ENV === 'development') {
      console.error(errorMessage);
    }
  },
  warn: (message: string) => {
    logToServer('warn', message);
    if (process.env.NODE_ENV === 'development') {
      console.warn(message);
    }
  },
  info: (message: string) => {
    logToServer('info', message);
    if (process.env.NODE_ENV === 'development') {
      console.info(message);
    }
  }
}; 