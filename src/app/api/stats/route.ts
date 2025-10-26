import { NextResponse } from 'next/server'
import { detectionHistory, lastDetectionTime } from '@/lib/detectionHistory'

export async function GET() {
  try {
    const history = detectionHistory || []
    const latest = history.length > 0 ? history[history.length - 1] : []

    const totalPeople = latest.length
    const males = latest.filter((d: any) => d.gender === 'male').length
    const females = latest.filter((d: any) => d.gender === 'female').length
    const children = latest.filter((d: any) => d.ageGroup === 'child').length
    const adults = latest.filter((d: any) => d.ageGroup === 'adult').length

    const historicalData = history.map(h => h.length)
    const peakCount = historicalData.length > 0 ? Math.max(...historicalData) : 0
    const averageCount = historicalData.length > 0 ? historicalData.reduce((s, v) => s + v, 0) / historicalData.length : 0

    return NextResponse.json({
      totalPeople,
      males,
      females,
      children,
      adults,
      peakCount,
      averageCount,
      detectionTime: lastDetectionTime,
      historicalData,
    })
  } catch (err) {
    console.error('Stats error:', err)
    return NextResponse.json({
      totalPeople: 0,
      males: 0,
      females: 0,
      children: 0,
      adults: 0,
      peakCount: 0,
      averageCount: 0,
      detectionTime: lastDetectionTime,
      historicalData: [],
    })
  }
}
