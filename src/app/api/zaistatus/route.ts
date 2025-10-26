import { NextResponse } from 'next/server'
import { getZaiStatus } from '@/lib/zai'

export async function GET() {
  try {
    const status = getZaiStatus()
    return NextResponse.json({ ok: true, status })
  } catch (err) {
    console.error('ZAI status error:', err)
    return NextResponse.json({ ok: false, status: null }, { status: 500 })
  }
}
