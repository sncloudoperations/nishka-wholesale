const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir);
}

const { combine, timestamp, printf, colorize, json } = winston.format;

// Custom format for console
const consoleFormat = printf(({ level, message, timestamp, stack }) => {
    return `${timestamp} [${level}]: ${stack || message}`;
});

const logger = winston.createLogger({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.errors({ stack: true }),
        json()
    ),
    defaultMeta: { service: 'erp-backend' },
    transports: [
        // Write all logs with importance level of `error` or less to `error.log`
        new winston.transports.File({
            filename: path.join(logsDir, 'error.log'),
            level: 'error',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
        }),
        // Write all logs with importance level of `info` or less to `combined.log`
        new winston.transports.File({
            filename: path.join(logsDir, 'combined.log'),
            maxsize: 10485760, // 10MB
            maxFiles: 5,
        }),
    ],
});

// If we're not in production then log to the `console` with colors
if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: combine(
            colorize(),
            timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
            consoleFormat
        ),
    }));
} else {
    // In production also add console transport but with simple format (standard for PM2/Docker logs)
    logger.add(new winston.transports.Console({
        format: combine(
            timestamp(),
            json()
        ),
    }));
}

// Intercept console.log and console.error to winston
const originalLog = console.log;
const originalError = console.error;
const originalWarn = console.warn;

console.log = (...args) => {
    logger.info(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));
    if (process.env.NODE_ENV !== 'production') originalLog(...args);
};

console.error = (...args) => {
    logger.error(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));
    if (process.env.NODE_ENV !== 'production') originalError(...args);
};

console.warn = (...args) => {
    logger.warn(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));
    if (process.env.NODE_ENV !== 'production') originalWarn(...args);
};

module.exports = logger;
