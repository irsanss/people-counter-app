import { NextRequest, NextResponse } from 'next/server'
import { addDetectionSnapshot } from '@/lib/detectionHistory'
import { db } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const detections = body.detections || []

    // Store provided detections in shared server history
    addDetectionSnapshot(detections)

    // Persist snapshot to the database for durability (skip if no DATABASE_URL)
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
      console.warn('Failed to persist detection snapshot:', (dbErr as any)?.message || dbErr)
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Report detections error:', err)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
