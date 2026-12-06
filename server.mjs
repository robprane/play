import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);

// In-memory SSE rooms for WebRTC SDP/ICE signaling across all games
const rooms = new Map();

function sendSseEvent(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // ignore closed stream
  }
}

function broadcastRoomPeers(room) {
  const peerList = Array.from(room.peers.values()).map((p) => ({
    peerId: p.peerId,
    clientId: p.clientId || '',
    name: p.name,
    seed: p.seed,
    joinedAt: p.joinedAt,
  }));
  for (const peer of room.peers.values()) {
    sendSseEvent(peer.res, 'room_peers', { roomId: room.roomId, peers: peerList });
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const urlStr = req.url || '/';
  const parsedUrl = new URL(urlStr, `http://${req.headers.host || 'localhost'}`);

  // 0. Healthcheck endpoint
  if (parsedUrl.pathname === '/api/health' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'play-oreki',
        rooms: rooms.size,
        uptimeSec: Math.floor(process.uptime()),
      })
    );
    return;
  }

  // 1. Client diagnostic log endpoint for mobile debugging
  if (parsedUrl.pathname === '/api/client-log' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      console.log(`[CLIENT-LOG] ${new Date().toISOString()} ${body}`);
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  // 2. SSE & WebRTC Room Signaling API: /api/rooms/:roomId/events & /api/rooms/:roomId/signal
  if (parsedUrl.pathname.startsWith('/api/rooms/')) {
    const parts = parsedUrl.pathname.split('/').filter(Boolean);
    if (parts.length < 4) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }

    const roomId = decodeURIComponent(parts[2]).toUpperCase();
    const action = parts[3];

    if (req.method === 'GET' && action === 'events') {
      const peerId = parsedUrl.searchParams.get('peerId') || '';
      const clientId = parsedUrl.searchParams.get('clientId') || '';
      const name = parsedUrl.searchParams.get('name') || 'Player';
      const seed = parsedUrl.searchParams.get('seed') || '';

      if (!peerId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing peerId' }));
        return;
      }

      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        'Access-Control-Allow-Origin': '*',
      });

      let room = rooms.get(roomId);
      if (!room) {
        room = { roomId, peers: new Map() };
        rooms.set(roomId, room);
      }

      const existing = room.peers.get(peerId);
      const joinedAt = existing ? existing.joinedAt : Date.now();
      room.peers.set(peerId, { peerId, clientId, name, seed, res, joinedAt });

      sendSseEvent(res, 'connected', { roomId, peerId });
      broadcastRoomPeers(room);

      const heartbeat = setInterval(() => {
        try {
          res.write(`event: ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
        } catch {
          clearInterval(heartbeat);
        }
      }, 15000);

      req.on('close', () => {
        clearInterval(heartbeat);
        const currentRoom = rooms.get(roomId);
        if (currentRoom) {
          const currentPeer = currentRoom.peers.get(peerId);
          if (currentPeer && currentPeer.res === res) {
            currentRoom.peers.delete(peerId);
            if (currentRoom.peers.size === 0) {
              rooms.delete(roomId);
            } else {
              broadcastRoomPeers(currentRoom);
            }
          }
        }
      });
      return;
    }

    if (req.method === 'POST' && action === 'signal') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk.toString();
      });
      req.on('end', () => {
        try {
          const payload = JSON.parse(body);
          const room = rooms.get(roomId);
          if (!room) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Room not found' }));
            return;
          }

          const { targetPeerId, fromPeerId, signal } = payload;
          if (targetPeerId) {
            const target = room.peers.get(targetPeerId);
            if (target) {
              sendSseEvent(target.res, 'signal', { fromPeerId, targetPeerId, signal });
            }
          } else {
            for (const [id, peer] of room.peers.entries()) {
              if (id !== fromPeerId) {
                sendSseEvent(peer.res, 'signal', { fromPeerId, targetPeerId: id, signal });
              }
            }
          }

          const senderInRoom = Boolean(fromPeerId && room.peers.has(fromPeerId));
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, senderInRoom }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: String(err) }));
        }
      });
      return;
    }
  }

  // 3. Static file serving from dist/ with SPA fallback
  const safePath = path
    .normalize(decodeURIComponent(parsedUrl.pathname))
    .replace(/^(\.\.[\/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  // Never fallback missing static assets or PWA metadata to index.html
  if (!fs.existsSync(filePath)) {
    if (
      parsedUrl.pathname.startsWith('/assets/') ||
      parsedUrl.pathname.startsWith('/game-assets/') ||
      parsedUrl.pathname.startsWith('/audio/') ||
      parsedUrl.pathname.startsWith('/icons/') ||
      parsedUrl.pathname === '/manifest.webmanifest' ||
      parsedUrl.pathname === '/sw.js'
    ) {
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
      res.end('Asset not found');
      return;
    }
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Build not found. Run: npm run build');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  // Never aggressively cache index.html, Service Worker script, or PWA manifest
  if (ext === '.html' || ext === '.webmanifest' || parsedUrl.pathname === '/sw.js') {
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    let textContent = fs.readFileSync(filePath, 'utf8');
    if (textContent.charCodeAt(0) === 0xfeff) {
      textContent = textContent.slice(1);
    }
    res.end(textContent, 'utf8');
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const cacheControl =
    ext === '.js' || ext === '.css'
      ? 'public, max-age=31536000, immutable'
      : parsedUrl.pathname.startsWith('/icons/')
        ? 'public, max-age=300, must-revalidate'
        : 'public, max-age=86400';

  // Full HTTP Byte-Range support (required by iOS / iPadOS Safari AVFoundation for audio playback)
  const rangeHeader = req.headers.range;
  if (rangeHeader && typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
    const parts = rangeHeader.replace(/bytes=/, '').split('-');
    const start = parts[0] ? parseInt(parts[0], 10) : 0;
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
      res.writeHead(416, {
        'Content-Range': `bytes */${fileSize}`,
      });
      res.end();
      return;
    }

    const clampedEnd = Math.min(end, fileSize - 1);
    const chunkSize = clampedEnd - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${clampedEnd}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath, { start, end: clampedEnd }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': fileSize,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Play.oreki.co Web + SSE Signaling Server running on http://localhost:${PORT}`);
});
