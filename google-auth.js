// google-auth.js — "Sign in with Google" + Drive-linking in one consent step.
//
// Login, invite-gating, and Drive authorization are all handled by the same
// Google OAuth flow:
//   - Login:   we verify the returned ID token and use its `sub` as a stable
//              Google user id.
//   - Guests:  guests.js says who may use this server. The OAuth app itself can
//              then be published: while it is in "Testing", Google expires every
//              Drive link after seven days.
//   - Drive:   we request the drive scope up front, so a successful login
//              also grants Drive access (read the library, write uploads) —
//              no separate "connect your Drive" step.
//
// Requires GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET in the environment. The
// redirect URI must exactly match what's registered in Google Cloud Console
// (Credentials → your OAuth client → Authorized redirect URIs).

const { google } = require('googleapis');
const auth = require('./auth');

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
const SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  DRIVE_SCOPE,   // read + write: the library folder is user-made, and uploads add album folders to it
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

function getAuthUrl(email) {
  const client = newOAuth2Client();
  return client.generateAuthUrl({
    access_type: 'offline',   // request a refresh_token
    prompt: 'consent',        // force consent screen every time so we reliably
                               // get a refresh_token even for returning users
                               // (Google only issues one on first consent otherwise)
    scope: SCOPES,
    ...(email ? { login_hint: email } : {}), // already signed in: skip the account picker
  });
}

// Exchanges the ?code= from the callback for tokens, verifies the ID token,
// finds-or-creates the local user record, and stores the Drive refresh token.
// Returns the local user object.
async function handleCallback(code, inv) {
  const client = newOAuth2Client();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);

  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  // turned away before anything is stored. inv: the invite link they came through, if any
  const known = auth.findUserByGoogleId(payload.sub);
  const who = { googleId: payload.sub, email: payload.email, name: payload.name, pass: known && known.pass };
  const pass = payload.email_verified === false ? null : (inv && auth.check({ ...who, pass: { inv } })) || auth.check(who);
  if (!pass) throw Object.assign(new Error('not invited'), { notInvited: true });

  const user = auth.findOrCreateGoogleUser({
    googleId: payload.sub,
    email: payload.email,
    name: payload.name,
    picture: payload.picture,
  });

  if (pass.inv) auth.savePass(user.id, pass);

  // Google's consent screen lets people leave the Drive box unticked. The sign-in
  // still works then, but the token can't read Drive, so don't store it as a link
  // (and don't replace an earlier one that does work).
  const driveGranted = String(tokens.scope || '').split(' ').includes(DRIVE_SCOPE);

  // Google only sends a refresh_token on the user's FIRST consent (or when
  // prompt=consent forces re-consent, which we always do above) — guard
  // anyway in case a future change drops that.
  if (tokens.refresh_token && driveGranted) {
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

// True when a Drive call failed because the link itself is no good: the Drive box
// was left unticked, access was removed, or Google expired the token.
function isLinkError(e) {
  const status = Number(e && (e.code || (e.response && e.response.status)));
  const text = `${(e && e.message) || ''} ${JSON.stringify((e && e.response && e.response.data && e.response.data.error) || '')}`;
  return /invalid_grant/i.test(text) || (status === 403 && /insufficient authentication scopes|insufficientPermissions|ACCESS_TOKEN_SCOPE/i.test(text));
}

function driveForUser(user) {
  return google.drive({ version: 'v3', auth: clientForUser(user) });
}

module.exports = { isLinkError, getAuthUrl, handleCallback, driveForUser, clientForUser };
