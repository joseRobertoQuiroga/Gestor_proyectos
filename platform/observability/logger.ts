import pino from 'pino';

// Configure standard structured logger for the monorepo platform
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => {
      return { level: label.toUpperCase() };
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

logger.info('Structured logging initialized through platform/observability.');
