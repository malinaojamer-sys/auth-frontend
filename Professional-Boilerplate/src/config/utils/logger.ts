import winston from 'winston';
import path from 'path';
import { config } from '../env'

const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.metadata({ fillExcept: ['message', 'level', 'timestamp'] }),
    winston.format.json()
);

const consoleFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...rest }) => {
  const metaSource = (rest.metadata ?? rest) as Record<string, unknown>;
  const meta = Object.keys(metaSource).length ? JSON.stringify(metaSource) : '';
  return `${String(timestamp ?? '')} [${String(level)}]: ${String(message)} ${meta}`.trim();
})
);

export const logger = winston.createLogger({
    level: config.isProd ? 'info' : 'debug',
    format: logFormat,
    defaultMeta: { service: 'api' },
    transports: [
        new winston.transports.File({
            filename: path.join('logs', 'combined.log'),
            maxsize: 5242880,
            maxFiles: 5,
        }),
        new winston.transports.File({
            filename: path.join('logs', 'error.log'),
            level: 'error',
            maxsize: 5242880,
            maxFiles: 5,
        }),
    ],
    exitOnError: false,
});

if (config.isDev) {
    logger.add(new winston.transports.Console({
        format: consoleFormat,
    }));
}
