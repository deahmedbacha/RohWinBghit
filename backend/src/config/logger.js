const winston = require('winston');
const path = require('path');

const logFormat = winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
);

const logger = winston.createLogger({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: logFormat,
    defaultMeta: { service: 'rohwinbghit-backend' },
    transports: [
        //
        // - Write all logs with importance level of `error` or less to `error.log`
        // - Write all logs with importance level of `info` or less to `combined.log`
        //
        new winston.transports.File({ filename: path.join(__dirname, '../../logs/error.log'), level: 'error' }),
        new winston.transports.File({ filename: path.join(__dirname, '../../logs/combined.log') }),
    ],
});

// Console output everywhere: structured JSON in production (containers only keep
// stdout/stderr), human-readable elsewhere.
logger.add(new winston.transports.Console(
    process.env.NODE_ENV === 'production'
        ? {}
        : { format: winston.format.combine(winston.format.colorize(), winston.format.simple()) }
));

module.exports = logger;
