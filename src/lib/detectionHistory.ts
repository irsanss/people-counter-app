// Shared in-memory detection history used by server routes and socket handlers.
export type DetectionResult = {
  id: string
  confidence: number
  gender: 'male' | 'female' | 'unknown'
  ageGroup: 'adult' | 'child' | 'unknown'
  bbox?: { x: number; y: number; width: number; height: number }
}

export const detectionHistory: DetectionResult[][] = []
export let lastDetectionTime = new Date().toISOString()

export function addDetectionSnapshot(detections: DetectionResult[] | any[], cap = 100) {
  detectionHistory.push(detections as DetectionResult[])
  if (detectionHistory.length > cap) detectionHistory.shift()
  lastDetectionTime = new Date().toISOString()
}
