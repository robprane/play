import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { IncomingMessage, ServerResponse } from 'http'

interface RoomPeer {
  peerId: string
  name: string
  seed: string
  res: ServerResponse
  joinedAt: number
}

interface RoomState {
  roomId: string
  peers: Map<string, RoomPeer>
}

function createSseRoomSignalingPlugin(): Plugin {
  const rooms = new Map<string, RoomState>()

  const sendSseEvent = (res: ServerResponse, event: string, data: unknown) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    } catch {
      // ignore closed stream
    }
  }

  const broadcastRoomPeers = (room: RoomState) => {
    const peerList = Array.from(room.peers.values()).map((p) => ({
      peerId: p.peerId,
      name: p.name,
      seed: p.seed,
      joinedAt: p.joinedAt,
    }))
    for (const peer of room.peers.values()) {
      sendSseEvent(peer.res, 'room_peers', { roomId: room.roomId, peers: peerList })
    }
  }

  return {
    name: 'play-sse-signaling',
    transformIndexHtml(html) {
      return html.replace(/<script type="module"/g, '<script data-cfasync="false" type="module"')
    },
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const urlStr = req.url || ''
        if (urlStr === '/api/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, service: 'play-oreki-dev', rooms: rooms.size }))
          return
        }
        if (!urlStr.startsWith('/api/rooms/')) {
          next()
          return
        }

        const parsedUrl = new URL(urlStr, 'http://localhost')
        const parts = parsedUrl.pathname.split('/').filter(Boolean)
        if (parts.length < 4) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: 'Not found' }))
          return
        }

        const roomId = decodeURIComponent(parts[2]).toUpperCase()
        const action = parts[3]

        if (req.method === 'GET' && action === 'events') {
          const peerId = parsedUrl.searchParams.get('peerId') || ''
          const name = parsedUrl.searchParams.get('name') || 'Игрок'
          const seed = parsedUrl.searchParams.get('seed') || ''

          if (!peerId) {
            res.statusCode = 400
            res.end(JSON.stringify({ error: 'Missing peerId' }))
            return
          }

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          })

          let room = rooms.get(roomId)
          if (!room) {
            room = { roomId, peers: new Map() }
            rooms.set(roomId, room)
          }

          const existing = room.peers.get(peerId)
          const joinedAt = existing ? existing.joinedAt : Date.now()
          room.peers.set(peerId, { peerId, name, seed, res, joinedAt })

          sendSseEvent(res, 'connected', { roomId, peerId })
          broadcastRoomPeers(room)

          const heartbeat = setInterval(() => {
            try {
              res.write(': heartbeat\n\n')
            } catch {
              clearInterval(heartbeat)
            }
          }, 15000)

          req.on('close', () => {
            clearInterval(heartbeat)
            const currentRoom = rooms.get(roomId)
            if (currentRoom) {
              const currentPeer = currentRoom.peers.get(peerId)
              if (currentPeer && currentPeer.res === res) {
                currentRoom.peers.delete(peerId)
                if (currentRoom.peers.size === 0) {
                  rooms.delete(roomId)
                } else {
                  broadcastRoomPeers(currentRoom)
                }
              }
            }
          })
          return
        }

        if (req.method === 'POST' && action === 'signal') {
          let body = ''
          req.on('data', (chunk) => {
            body += chunk.toString()
          })
          req.on('end', () => {
            try {
              const payload = JSON.parse(body)
              const room = rooms.get(roomId)
              if (!room) {
                res.writeHead(404, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ ok: false, error: 'Room not found' }))
                return
              }

              const { targetPeerId, fromPeerId, signal } = payload
              if (targetPeerId) {
                const target = room.peers.get(targetPeerId)
                if (target) {
                  sendSseEvent(target.res, 'signal', { fromPeerId, targetPeerId, signal })
                }
              } else {
                for (const [id, peer] of room.peers.entries()) {
                  if (id !== fromPeerId) {
                    sendSseEvent(peer.res, 'signal', { fromPeerId, targetPeerId: id, signal })
                  }
                }
              }

              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: true }))
            } catch (err) {
              res.writeHead(400, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: false, error: String(err) }))
            }
          })
          return
        }

        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), createSseRoomSignalingPlugin()],
  server: {
    host: true,
    port: 5173,
  },
})
