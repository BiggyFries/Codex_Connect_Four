# BiggyFries Connect 4

This repo ships a clean, real-time Connect 4 experience powered by a Cloudflare Worker + Durable Object backend and a static front end.

## Deploy the server (Cloudflare Worker)

1. Install Wrangler if you do not have it yet:
   ```bash
   npm install -g wrangler
   ```
2. Authenticate Wrangler:
   ```bash
   wrangler login
   ```
3. Deploy the worker from this repo:
   ```bash
   wrangler deploy
   ```
4. Copy the deployed Worker URL (it looks like `https://biggyfries-connect4.<your-subdomain>.workers.dev`).

## Host the front end (Cloudflare Pages or any static host)

### Cloudflare Pages (recommended)
1. Create a new Pages project from this repo.
2. Set the build output directory to the root (no build step needed).
3. Deploy.

### Any static host
Just upload `index.html`, `styles.css`, and `app.js` to any static host.

## Play

1. Open the front end in your browser.
2. Paste the Worker URL into the **Server URL** field.
3. Create a room and share the room link with your friend.
4. Click a column to drop your disc.

Have fun with BiggyFries Connect 4!
