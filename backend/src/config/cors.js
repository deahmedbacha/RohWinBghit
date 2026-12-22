/**
 * CORS policy, shared by the REST API and Socket.IO.
 *
 * Allowed origins:
 *   - CORS_ORIGIN: comma-separated exact origins (required in production)
 *   - CORS_VERCEL_PROJECT_SLUG: optional, previews of ONE Vercel project. The
 *     *.vercel.app domain is shared by everyone, so it is never allowed as a whole.
 */

'use strict';

const logger = require('./logger');

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function isOriginAllowed(origin, env = process.env) {
    // No Origin header → mobile apps, server-to-server, health checks
    if (!origin) return true;

    const allowed = (env.CORS_ORIGIN || '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
    if (allowed.includes(origin)) return true;

    // "<project>-<hash or branch>-<team>.vercel.app": the slug must hold project
    // AND team ("project:team") so that nobody can register a look-alike name.
    const [project, team] = (env.CORS_VERCEL_PROJECT_SLUG || '').split(':').map((s) => s.trim());
    if (project && team) {
        const preview = new RegExp(`^https://${escapeRegExp(project)}-[a-z0-9-]+-${escapeRegExp(team)}\\.vercel\\.app$`);
        if (preview.test(origin)) return true;
    }

    // Local development tools, never in production
    return env.NODE_ENV !== 'production';
}

const corsOptions = {
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    origin: (origin, callback) => {
        const allowed = isOriginAllowed(origin);
        if (!allowed) logger.warn('[CORS] blocked origin', { origin });
        // `false` = no CORS headers: the browser blocks the response
        callback(null, allowed);
    },
};

module.exports = { corsOptions, isOriginAllowed };
