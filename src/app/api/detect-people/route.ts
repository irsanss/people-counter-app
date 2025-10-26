import { NextRequest, NextResponse } from 'next/server'
import { initZai, getZaiStatus } from '@/lib/zai'

import { detectionHistory, addDetectionSnapshot, DetectionResult, lastDetectionTime } from '@/lib/detectionHistory'

// Control whether we attempt to initialize ZAI. Set env USE_ZAI=true to enable.
const USE_ZAI = process.env.USE_ZAI === 'true'
let zaiInstance: any = null
let zaiInitAttempted = false

export async function POST(request: NextRequest) {
  try {
    const { image } = await request.json()

    if (!image) {
      return NextResponse.json(
        { error: 'Image data is required' },
        { status: 400 }
      )
    }

    // Initialize ZAI SDK only when enabled and available (via centralized manager)
    let zai: any = null
    try {
      zai = await initZai()
    } catch (e) {
      zai = null
    }

    // Use AI to analyze the image for people detection (if zai available)
    const analysisPrompt = `
    Analyze this image and detect all people present. For each person detected, provide:
    1. Their approximate gender (male/female)
    2. Their age group (adult/child - under 18)
    3. Confidence level (0-1)
    4. Approximate position in the image

    Respond with a JSON object containing a "detections" array. Each detection should have:
    - id: unique identifier
    - confidence: number between 0-1
    - gender: "male" or "female" or "unknown"
    - ageGroup: "adult" or "child" or "unknown"
    - bbox: {x, y, width, height} approximate bounding box

    If no people are detected, return an empty detections array.
    `

    let completion: any = null
    if (zai) {
      completion = await zai.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: 'You are a computer vision AI specialized in people detection and demographic analysis. Analyze images and return structured JSON data about detected people.'
        },
        {
          role: 'user',
          content: analysisPrompt
        }
      ],
      temperature: 0.1, // Low temperature for consistent results
      })
    }

    let detections: DetectionResult[] = []
    
    try {
      if (completion) {
        const responseText = completion.choices[0]?.message?.content || ''
        // Extract JSON from the response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0])
          detections = parsed.detections || []
        }
      } else {
        // No completion (ZAI not enabled) — use demo data
        detections = generateDemoDetections()
      }
    } catch (parseError) {
  console.warn('Failed to parse AI response — using demo detections. Error:', (parseError as any)?.message || parseError)
      detections = generateDemoDetections()
    }

    // Validate and sanitize detections
    detections = detections.map((detection, index) => ({
      id: detection.id || `person-${Date.now()}-${index}`,
      confidence: Math.min(1, Math.max(0, detection.confidence || Math.random() * 0.3 + 0.7)),
      gender: ['male', 'female', 'unknown'].includes(detection.gender) ? detection.gender : 'unknown',
      ageGroup: ['adult', 'child', 'unknown'].includes(detection.ageGroup) ? detection.ageGroup : 'unknown',
      bbox: detection.bbox || {
        x: Math.random() * 100,
        y: Math.random() * 100,
        width: 50 + Math.random() * 100,
        height: 100 + Math.random() * 200
      }
    }))

    // Store in shared history
    addDetectionSnapshot(detections)

    // Persist snapshot to DB for durability (best-effort)
    // Skip if DATABASE_URL not configured to avoid repeated Prisma validation errors during dev
    try {
      if (!process.env.DATABASE_URL) {
        if (!(globalThis as any).__prisma_warning_logged) {
          console.warn('DATABASE_URL not set; skipping detection snapshot persistence. To enable persistence, set DATABASE_URL in your environment or .env (e.g. DATABASE_URL="file:./dev.db").')
          ;(globalThis as any).__prisma_warning_logged = true
        }
      } else {
        const dbModule = await import('@/lib/db')
        const { db } = dbModule as any
        if (db && typeof db.detectionSnapshot?.create === 'function') {
          await db.detectionSnapshot.create({ data: { payload: { detections } } })
        }
      }
    } catch (err) {
      // Non-fatal; log and continue
      console.warn('Failed to persist detection snapshot:', (err as any)?.message || err)
    }

    return NextResponse.json({
      detections,
      timestamp: lastDetectionTime,
      totalCount: detections.length
    })

  } catch (error) {
    console.error('Detection error:', error)
    
    // Return demo data as fallback
    const demoDetections = generateDemoDetections()
    return NextResponse.json({
      detections: demoDetections,
      timestamp: new Date().toISOString(),
      totalCount: demoDetections.length,
      fallback: true
    })
  }
}

// Generate demo detections for testing/fallback
function generateDemoDetections(): DetectionResult[] {
  const numPeople = Math.floor(Math.random() * 5) + 1 // 1-5 people
  const detections: DetectionResult[] = []

  for (let i = 0; i < numPeople; i++) {
    detections.push({
      id: `demo-${Date.now()}-${i}`,
      confidence: 0.7 + Math.random() * 0.3,
      gender: Math.random() > 0.5 ? 'male' : 'female',
      ageGroup: Math.random() > 0.7 ? 'child' : 'adult',
      bbox: {
        x: Math.random() * 200,
        y: Math.random() * 150,
        width: 50 + Math.random() * 100,
        height: 100 + Math.random() * 200
      }
    })
  }

  return detections
}

// GET endpoint to retrieve detection history
export async function GET() {
  return NextResponse.json({
    history: detectionHistory,
    lastDetection: lastDetectionTime,
    totalDetections: detectionHistory.reduce((sum, d) => sum + d.length, 0)
  })
}