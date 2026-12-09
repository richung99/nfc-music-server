// google-auth.js — "Sign in with Google" + Drive-linking in one consent step.
//
// Login, invite-gating, and Drive authorization are all handled by the same
// Google OAuth flow:
//   - Login:   we verify the returned ID token and use its `sub` as a stable
//              Google user id.
//   - Invites: the OAuth consent screen stays in "Testing" publishing status
//              with an explicit test-user allowlist in Google Cloud Console —
//              only those accounts can complete sign-in at all. Nothing to
//              enforce on our end.
//   - Drive:   we request the drive scope up front, so a successful login
//              also grants Drive access (read the library, write uploads) —
//              no separate "connect your Drive" step.
//
// Requires GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET in the environment. The
// redirect URI must exactly match what's registered in Google Cloud Console
// (Credentials → your OAuth client → Authorized redirect URIs).

const { google } = require('googleapis');
const auth = require('./auth');

const SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/drive',   // read + write: the library folder is user-made, and uploads add album folders to it
];

function redirectUri() {
  // BASE_URL should be set to the public origin, e.g. https://retrochung.com
  // Falls back to localhost for local dev.
  const base = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
  return `${base.replace(/\/$/, '')}/auth/google/callback`;
}

function newOAuth2Client() {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    throw new Error('GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set in environment.');
  }
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    redirectUri()
  );
}

function getAuthUrl() {
  const client = newOAuth2Client();
  return client.generateAuthUrl({
    access_type: 'offline',   // request a refresh_token
    prompt: 'consent',        // force consent screen every time so we reliably
                               // get a refresh_token even for returning users
                               // (Google only issues one on first consent otherwise)
    scope: SCOPES,
  });
}

// Exchanges the ?code= from the callback for tokens, verifies the ID token,
// finds-or-creates the local user record, and stores the Drive refresh token.
// Returns the local user object.
async function handleCallback(code) {
  const client = newOAuth2Client();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);

  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();

  const user = auth.findOrCreateGoogleUser({
    googleId: payload.sub,
    email: payload.email,
    name: payload.name,
    picture: payload.picture,
  });

  // Google only sends a refresh_token on the user's FIRST consent (or when
  // prompt=consent forces re-consent, which we always do above) — guard
  // anyway in case a future change drops that.
  if (tokens.refresh_token) {
    auth.saveDriveRefreshToken(user.id, tokens.refresh_token);
  }

  return user;
}

// Builds an authenticated OAuth2 client for a given user, using their stored
// refresh token. google-auth-library handles access-token refresh internally
// on each API call.
function clientForUser(user) {
  if (!user.drive || !user.drive.refreshToken) {
    throw new Error('No Drive access linked for this account.');
  }
  const client = newOAuth2Client();
  client.setCredentials({ refresh_token: user.drive.refreshToken });
  return client;
}

function driveForUser(user) {
  return google.drive({ version: 'v3', auth: clientForUser(user) });
}

module.exports = { getAuthUrl, handleCallback, driveForUser, clientForUser };
