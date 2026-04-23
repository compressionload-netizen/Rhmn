# Private Two-Person Chat (Ephemeral, Password-Protected)

This is a minimal private chat app for two (or more) people using invite-only rooms + password protection. Messages are ephemeral (kept in memory only while users are connected). The server stores only an in-memory bcrypt hash of each room password.

Features
- Create a room (password required). Server returns a roomId (UUID).
- Share the roomId (or link) and the password to invite a friend.
- Real-time messaging via Socket.IO.
- No persistent message history (ephemeral).
- Simple typing indicator and presence count.

Security notes
- Anyone with the roomId + password can join. Keep both private.
- This is NOT end-to-end encrypted. The server sees message contents.
- For production, run behind HTTPS and a hosted provider; do not expose the server to untrusted networks.
- For stronger privacy, implement an E2EE scheme (client-side key exchange + message encryption) — I can help add this if needed.

Run locally
1. Install dependencies:
   npm install

2. Start the server:
   npm start

3. Open http://localhost:3000 in your browser.

API endpoints
- POST /create
  - Body: { "password": "your-room-password" }
  - Response: { "roomId": "<uuid>" }

Socket events
- Client -> server:
  - 'join-room' : { roomId, password, name }
  - 'message' : { text }
  - 'typing' : true|false
- Server -> client:
  - 'joined' : { roomId }
  - 'join-error' : { message }
  - 'message' : { from, text, ts }
  - 'system-message' : { text, ts }
  - 'typing' : { from, typing }
  - 'presence' : { count }

Deploy
- This app can be deployed to a host that supports Node.js (Render, Railway, Heroku, Fly.io, etc.).
- Ensure you serve via HTTPS in production.
- Consider using a process manager (PM2) or Docker for stability.

If you want:
- I can add optional persistent history via SQLite.
- I can add account-based auth or invite-only users tied to emails.
- I can push this to a GitHub repo for you or prepare a Dockerfile/deployment manifest.
