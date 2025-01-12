export const logger = {
  info: (message: string, data?: any) => {
    console.log(new Date().toISOString(), '[INFO]', message, data ? JSON.stringify(data, null, 2) : '');
  },
  error: (message: string, data?: any) => {
    console.error(new Date().toISOString(), '[ERROR]', message, data ? JSON.stringify(data, null, 2) : '');
  },
  warn: (message: string, data?: any) => {
    console.warn(new Date().toISOString(), '[WARN]', message, data ? JSON.stringify(data, null, 2) : '');
  }
}; 