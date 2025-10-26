import { Server } from 'socket.io';
import { detectionHistory, addDetectionSnapshot } from '@/lib/detectionHistory'

// Lazy import db in handlers when needed
export const setupSocket = (io: Server) => {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Send initial stats/history to the client
    try {
      socket.emit('history', { history: detectionHistory })
    } catch (err) {
      console.warn('Failed to send initial history to client:', err)
    }

    // Handle reported detections from clients (tracked persons payload)
    socket.on('report-detections', async (payload: { detections: any[] }) => {
      try {
        const detections = payload?.detections || []

        // Store in in-memory history
        detectionHistory.push(detections)
        if (detectionHistory.length > 100) detectionHistory.shift()

        // Persist snapshot (best-effort)
        try {
          const dbModule = await import('@/lib/db')
          const { db } = dbModule as any
          if (db && typeof db.detectionSnapshot?.create === 'function') {
              // try to persist snapshot (skip if no DATABASE_URL)
              try {
                if (!process.env.DATABASE_URL) {
                  if (!(globalThis as any).__prisma_warning_logged) {
                    console.warn('DATABASE_URL not set; skipping detection snapshot persistence. To enable persistence, set DATABASE_URL in your environment or .env (e.g. DATABASE_URL="file:./dev.db").')
                    ;(globalThis as any).__prisma_warning_logged = true
                  }
                } else {
                  await db.detectionSnapshot.create({ data: { payload: { detections } } })
                }
              } catch (dbErr) {
                console.warn('Failed to persist snapshot from socket report:', (dbErr as any)?.message || dbErr)
              }
          }
        } catch (dbErr) {
          console.warn('Unable to persist detection snapshot from socket:', (dbErr as any)?.message || dbErr)
        }

        // Broadcast update to all connected clients
        io.emit('detections-updated', { detections, timestamp: new Date().toISOString() })
      } catch (err) {
        console.error('Error processing report-detections socket event:', err)
      }
    })

    // Basic message echo (legacy)
    socket.on('message', (msg: { text: string; senderId: string }) => {
      socket.emit('message', {
        text: `Echo: ${msg.text}`,
        senderId: 'system',
        timestamp: new Date().toISOString(),
      });
    })

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    })
  });
};