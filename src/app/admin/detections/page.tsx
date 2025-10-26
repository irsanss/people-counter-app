import React from 'react'
import { db } from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default async function Page() {
  // Server-side: fetch recent snapshots
  let snapshots: { id: string; timestamp: string; payload: any }[] = []
  try {
    snapshots = await db.detectionSnapshot.findMany({ orderBy: { timestamp: 'desc' }, take: 100 })
  } catch (err) {
    console.error('Failed to load detection snapshots:', err)
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Detection Snapshots</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {snapshots.length === 0 && <div className="text-sm text-muted-foreground">No snapshots found.</div>}
            {snapshots.map((s) => (
              <div key={s.id} className="border rounded-md p-3 bg-background/50">
                <div className="text-xs text-muted-foreground">{new Date(s.timestamp).toLocaleString()}</div>
                <div className="text-sm font-medium mt-1">{Array.isArray(s.payload?.detections) ? `${s.payload.detections.length} detections` : 'Snapshot'}</div>
                <pre className="mt-2 overflow-auto text-xs bg-muted p-2 rounded">{JSON.stringify(s.payload, null, 2)}</pre>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
