export const logger = {
  info: (message: string, data?: unknown) => {
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'INFO',
      message,
      data: data || undefined
    }));
  },
  error: (message: string, data?: unknown) => {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'ERROR',
      message,
      data: data || undefined
    }));
  },
  warn: (message: string, data?: unknown) => {
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'WARN',
      message,
      data: data || undefined
    }));
  }
}; 
