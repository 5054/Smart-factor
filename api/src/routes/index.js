import { createVsdcClient } from '../../../buyer-verification/src/vsdc-client.js';
import { createMailer, createSms } from '../lib/messaging.js';
import { ApiError } from '../middleware/errors.js';
import { createAuthRepository } from '../repositories/auth.js';
import { createAuthService } from '../services/auth.js';
import { authProtectedRoutes, authPublicRoutes } from './auth.js';

// Builds every feature's services once. Tests pass `overrides` (e.g. a fake mailer).
export function buildServices({ db, config, fetch = globalThis.fetch, overrides = {} }) {
  if (!db) return null;
  const vsdc = config.services.vsdc
    ? createVsdcClient({ baseUrl: config.services.vsdc, timeoutMs: config.serviceTimeoutMs, fetch })
    : null;
  const mailer = overrides.mailer ?? createMailer({ smtpUrl: config.messaging?.smtpUrl, from: config.messaging?.mailFrom });
  const sms = overrides.sms ?? createSms({ username: config.messaging?.atUsername, apiKey: config.messaging?.atApiKey, fetch });

  const auth = createAuthService({
    repo: createAuthRepository({ db }), vsdc, mailer, sms,
    jwtSecret: config.jwtSecret, devCodes: config.devCodes ?? false, settings: overrides.authSettings,
  });
  return { auth };
}

const noDatabase = (_req, _res, next) => next(new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is not configured'));

/** Routes that need no access token: sign-up and sign-in. */
export function mountPublicRoutes(router, { services, config }) {
  if (!services) return router.use('/auth', noDatabase);
  router.use(authPublicRoutes({ auth: services.auth, jwtSecret: config.jwtSecret }));
}

/** Routes behind the access token. */
export function mountProtectedRoutes(router, { services }) {
  if (!services) return router.use('/me', noDatabase);
  router.use(authProtectedRoutes({ auth: services.auth }));
}
