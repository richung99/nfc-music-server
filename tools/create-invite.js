// tools/create-invite.js — generate an invite code for a new account.
// Usage: node tools/create-invite.js "for Alex"
const { createInvite } = require('../auth');
const note = process.argv.slice(2).join(' ');
const code = createInvite(note);
console.log(`Invite code: ${code}${note ? `  (${note})` : ''}`);
console.log(`Share this with the signup page — each code works once.`);
