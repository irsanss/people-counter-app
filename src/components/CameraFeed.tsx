'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { io, Socket } from 'socket.io-client'
import { Slider } from '@/components/ui/slider'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Camera, CameraOff, Play, Square, AlertCircle, Search, RefreshCw } from 'lucide-react'

interface NDISource {
  name: string
  url: string
  ip: string
  status: 'available' | 'unavailable'
}

interface CameraFeedProps {
  source: 'webcam' | 'ndi'
  ndiSource: string
  isDetecting: boolean
  onDetectionChange: (detecting: boolean) => void
  onNDISourceChange: (source: string) => void
}

export default function CameraFeed({ source, ndiSource, isDetecting, onDetectionChange, onNDISourceChange }: CameraFeedProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string>('')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [detectionResults, setDetectionResults] = useState<any[]>([])
  const recentFrames = useRef<any[][]>([])
  // Simple tracker state to assign stable IDs to detections across frames
  const trackedPersons = useRef<Record<string, any>>({})
  const TRACK_IOU_THRESHOLD = 0.4
  const TRACK_MAX_MISSING = 3 // frames before a track is removed
  const [processingFrame, setProcessingFrame] = useState(false)
  const [minConfidence, setMinConfidence] = useState(0.5)
  const [captureIntervalMs, setCaptureIntervalMs] = useState(1000)
  const [useHungarian, setUseHungarian] = useState(true)
  const smoothedCounts = useRef({ total: 0, males: 0, females: 0, children: 0, adults: 0 })
  const [smoothAlpha, setSmoothAlpha] = useState(0.6)
  const SMOOTH_ALPHA = smoothAlpha // higher = more responsive, lower = smoother
  const [ndiSources, setNdiSources] = useState<NDISource[]>([])
  const [isScanningNDI, setIsScanningNDI] = useState(false)
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('')
  const socketRef = useRef<any>(null)

  const startWebcam = async () => {
    try {
      const constraints: MediaStreamConstraints = {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          // if a deviceId is selected, request that device specifically
          ...(selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : {}),
        }
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints)
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream
        setStream(mediaStream)
        setIsStreaming(true)
        setError('')
      }
    } catch (err) {
      // Provide a more specific error message when possible
      if ((err as any)?.name === 'NotAllowedError' || (err as any)?.name === 'SecurityError') {
        setError('Camera permission denied. Please allow camera access in your browser.')
      } else if ((err as any)?.name === 'NotFoundError') {
        setError('No webcam found. Please connect a camera or select a different device.')
      } else {
        setError('Failed to access webcam. Please ensure camera permissions are granted.')
      }
      console.error('Webcam error:', err)
    }
  }

  // Enumerate video input devices and set state (labels available after permission granted)
  const refreshVideoDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const videoInputs = devices.filter(d => d.kind === 'videoinput')
      setVideoDevices(videoInputs)

      // If no selected device, pick the first available
      if (!selectedDeviceId && videoInputs.length > 0) {
        // prefer a device that exposes a non-empty deviceId (labels/ids may be empty until permission granted)
        const firstWithId = videoInputs.find(d => d.deviceId && d.deviceId.trim() !== '')
        setSelectedDeviceId((firstWithId && firstWithId.deviceId) || videoInputs[0].deviceId)
      }
    } catch (err) {
      console.error('Error enumerating devices:', err)
    }
  }

  const stopWebcam = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
      setStream(null)
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setIsStreaming(false)
    onDetectionChange(false)
  }

  const scanNDISources = async () => {
    setIsScanningNDI(true)
    setError('')
    
    try {
      // Simulate NDI discovery (in production, you'd use NDI.js or similar)
      // For demo purposes, we'll create some mock NDI sources
      await new Promise(resolve => setTimeout(resolve, 2000)) // Simulate scanning delay
      
      const mockSources: NDISource[] = [
        {
          name: 'Camera 1 - Main Hall',
          url: 'ndi://camera1.local',
          ip: '192.168.1.100',
          status: 'available'
        },
        {
          name: 'Camera 2 - Entrance',
          url: 'ndi://camera2.local', 
          ip: '192.168.1.101',
          status: 'available'
        },
        {
          name: 'Studio Camera A',
          url: 'ndi://studio-a.local',
          ip: '192.168.1.102',
          status: 'unavailable'
        },
        {
          name: 'Mobile Camera',
          url: 'ndi://mobile.local',
          ip: '192.168.1.103',
          status: 'available'
        }
      ]
      
      setNdiSources(mockSources)
    } catch (err) {
      setError('Failed to scan for NDI sources')
      console.error('NDI scan error:', err)
    } finally {
      setIsScanningNDI(false)
    }
  }

  const startNDI = async () => {
    if (!ndiSource) {
      setError('Please select an NDI source')
      return
    }
    
    try {
      setError('')
      setIsStreaming(true)
      
      // In production, you would connect to the actual NDI stream here
      // For demo purposes, we'll simulate the connection
      if (videoRef.current) {
        videoRef.current.poster = '/api/placeholder/1280/720'
      }
    } catch (err) {
      setError('Failed to connect to NDI source. Please check the source.')
      console.error('NDI connection error:', err)
    }
  }

  const stopNDI = () => {
    setIsStreaming(false)
    onDetectionChange(false)
  }

  const startStream = () => {
    if (source === 'webcam') {
      startWebcam()
    } else {
      startNDI()
    }
  }

  const stopStream = () => {
    if (source === 'webcam') {
      stopWebcam()
    } else {
      stopNDI()
    }
  }

  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !isStreaming || !isDetecting) return

    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!ctx) return

    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480

    // Draw current frame into hidden capture canvas
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    // Convert to base64 for API call
    const imageData = canvas.toDataURL('image/jpeg', 0.8)

    // Send to detection API
    detectPeople(imageData)
    // Also clear overlay before detection response arrives
    if (overlayRef.current) {
      const octx = overlayRef.current.getContext('2d')
      if (octx) {
        overlayRef.current.width = canvas.width
        overlayRef.current.height = canvas.height
        octx.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height)
      }
    }
  }, [isStreaming, isDetecting])

  const detectPeople = async (imageData: string) => {
    if (processingFrame) return
    
    setProcessingFrame(true)
    
    try {
      const response = await fetch('/api/detect-people', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ image: imageData }),
      })

      if (!response.ok) {
        throw new Error('Detection failed')
      }

      const results = await response.json()
      let detections = results.detections || []

      // Basic confidence filtering
      detections = detections.filter((d: any) => (d.confidence ?? 1) >= minConfidence)

      // Non-maximum suppression (NMS) to remove overlapping duplicate boxes
      const nms = (boxes: any[], iouThreshold = 0.45) => {
        if (!boxes || boxes.length === 0) return []
        const pick: any[] = []
        // clone with area
        let items = boxes.map(b => ({ ...b, area: (b.bbox?.width || 0) * (b.bbox?.height || 0) }))
        // sort by confidence desc
        items.sort((a, b) => (b.confidence || 0) - (a.confidence || 0))

        const iou = (a: any, b: any) => {
          if (!a.bbox || !b.bbox) return 0
          const ax1 = a.bbox.x, ay1 = a.bbox.y, ax2 = a.bbox.x + a.bbox.width, ay2 = a.bbox.y + a.bbox.height
          const bx1 = b.bbox.x, by1 = b.bbox.y, bx2 = b.bbox.x + b.bbox.width, by2 = b.bbox.y + b.bbox.height
          const ix1 = Math.max(ax1, bx1)
          const iy1 = Math.max(ay1, by1)
          const ix2 = Math.min(ax2, bx2)
          const iy2 = Math.min(ay2, by2)
          const iw = Math.max(0, ix2 - ix1)
          const ih = Math.max(0, iy2 - iy1)
          const inter = iw * ih
          const areaA = (ax2 - ax1) * (ay2 - ay1)
          const areaB = (bx2 - bx1) * (by2 - by1)
          const union = areaA + areaB - inter
          return union > 0 ? inter / union : 0
        }

        while (items.length > 0) {
          const current = items.shift()
          pick.push(current)
          items = items.filter(it => iou(current, it) < iouThreshold)
        }
        return pick
      }

      detections = nms(detections, 0.45)

      // --- Simple tracking: match detections to existing tracks via IoU ---
      // Each detection is expected to have a bbox {x,y,width,height}
      const newTracks: Record<string, any> = {}

      const iou = (a: any, b: any) => {
        const ax1 = a.x, ay1 = a.y, ax2 = a.x + a.width, ay2 = a.y + a.height
        const bx1 = b.x, by1 = b.y, bx2 = b.x + b.width, by2 = b.y + b.height
        const ix1 = Math.max(ax1, bx1)
        const iy1 = Math.max(ay1, by1)
        const ix2 = Math.min(ax2, bx2)
        const iy2 = Math.min(ay2, by2)
        const iw = Math.max(0, ix2 - ix1)
        const ih = Math.max(0, iy2 - iy1)
        const inter = iw * ih
        const areaA = (ax2 - ax1) * (ay2 - ay1)
        const areaB = (bx2 - bx1) * (by2 - by1)
        const union = areaA + areaB - inter
        return union > 0 ? inter / union : 0
      }

      // mark all existing tracks as unmatched initially
  // Kalman-like centroid tracker with assignment (Hungarian or greedy)
      // Track state: { id, bbox, centroid: {x,y}, velocity: {x,y}, lastSeen, missing, gender, ageGroup }
      const toCentroid = (b: any) => ({ x: (b.x || 0) + (b.width || 0) / 2, y: (b.y || 0) + (b.height || 0) / 2 })

      const assignmentThreshold = 120 // pixels

      const existingIds = Object.keys(trackedPersons.current)
      // Build predictions for existing tracks
      const preds: { id: string; x: number; y: number }[] = []
      for (const id of existingIds) {
        const t = trackedPersons.current[id]
        const centroid = t.centroid || toCentroid(t.bbox)
        const velocity = t.velocity || { x: 0, y: 0 }
        preds.push({ id, x: centroid.x + velocity.x, y: centroid.y + velocity.y })
      }

      // Compute detection centroids
      const detCentroids = detections.map((d: any, idx: number) => ({ idx, c: toCentroid(d.bbox || { x: 0, y: 0, width: 0, height: 0 }), det: d }))

      const matchedTracks = new Set<string>()
      const unmatchedDetections = new Set(detCentroids.map(dc => dc.idx))

      if (useHungarian && preds.length > 0 && detCentroids.length > 0) {
        // Build cost matrix (preds x dets) based on euclidean distance
        const n = Math.max(preds.length, detCentroids.length)
        const costMatrix: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => 1e6))
        for (let i = 0; i < preds.length; i++) {
          for (let j = 0; j < detCentroids.length; j++) {
            const dx = preds[i].x - detCentroids[j].c.x
            const dy = preds[i].y - detCentroids[j].c.y
            costMatrix[i][j] = Math.hypot(dx, dy)
          }
        }

        // Hungarian algorithm (simple implementation)
        const hungarian = (cost: number[][]) => {
          const N = cost.length
          const u = new Array(N + 1).fill(0)
          const v = new Array(N + 1).fill(0)
          const p = new Array(N + 1).fill(0)
          const way = new Array(N + 1).fill(0)
          for (let i = 1; i <= N; i++) {
            p[0] = i
            let j0 = 0
            const minv = new Array(N + 1).fill(Infinity)
            const used = new Array(N + 1).fill(false)
            do {
              used[j0] = true
              const i0 = p[j0]
              let delta = Infinity
              let j1 = 0
              for (let j = 1; j <= N; j++) if (!used[j]) {
                const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]
                if (cur < minv[j]) { minv[j] = cur; way[j] = j0 }
                if (minv[j] < delta) { delta = minv[j]; j1 = j }
              }
              for (let j = 0; j <= N; j++) {
                if (used[j]) { u[p[j]] += delta; v[j] -= delta } else { minv[j] -= delta }
              }
              j0 = j1
            } while (p[j0] !== 0)
            do {
              const j1 = way[j0]
              p[j0] = p[j1]
              j0 = j1
            } while (j0)
          }
          const ans = new Array(N).fill(-1)
          for (let j = 1; j <= N; j++) if (p[j] > 0 && p[j] <= N && j <= N) ans[p[j] - 1] = j - 1
          return ans
        }

        const assignment = hungarian(costMatrix)
        // assignment[i] = j assigned to i or -1
        for (let i = 0; i < preds.length; i++) {
          const j = assignment[i]
          if (j === -1 || j === undefined) continue
          if (j >= detCentroids.length) continue
          const dist = costMatrix[i][j]
          if (dist > assignmentThreshold) continue
          const predId = preds[i].id
          const det = detCentroids[j].det
          const track = trackedPersons.current[predId]
          const newCent = toCentroid(det.bbox || track.bbox)
          const oldCent = track.centroid || toCentroid(track.bbox)
          const velocity = track.velocity || { x: 0, y: 0 }
          const alphaV = 0.5
          const newVel = { x: velocity.x * (1 - alphaV) + (newCent.x - oldCent.x) * alphaV, y: velocity.y * (1 - alphaV) + (newCent.y - oldCent.y) * alphaV }
          track.bbox = det.bbox || track.bbox
          track.centroid = newCent
          track.velocity = newVel
          track.lastSeen = Date.now()
          track.missing = 0
          track.gender = det.gender || track.gender
          track.ageGroup = det.ageGroup || track.ageGroup
          newTracks[track.id] = track
          matchedTracks.add(track.id)
          unmatchedDetections.delete(j)
        }
      } else {
        // fallback to greedy assignment
        const predsLocal = preds
        // Build distance list
        const pairs: { id: string; detIdx: number; dist: number }[] = []
        for (const p of predsLocal) {
          for (const dc of detCentroids) {
            const dx = p.x - dc.c.x
            const dy = p.y - dc.c.y
            const dist = Math.hypot(dx, dy)
            pairs.push({ id: p.id, detIdx: dc.idx, dist })
          }
        }
        pairs.sort((a, b) => a.dist - b.dist)
        for (const pair of pairs) {
          if (!unmatchedDetections.has(pair.detIdx)) continue
          if (matchedTracks.has(pair.id)) continue
          if (pair.dist > assignmentThreshold) continue
          const det = detCentroids.find(d => d.idx === pair.detIdx)!.det
          const track = trackedPersons.current[pair.id]
          const newCent = toCentroid(det.bbox || track.bbox)
          const oldCent = track.centroid || toCentroid(track.bbox)
          const velocity = track.velocity || { x: 0, y: 0 }
          const alphaV = 0.5
          const newVel = { x: velocity.x * (1 - alphaV) + (newCent.x - oldCent.x) * alphaV, y: velocity.y * (1 - alphaV) + (newCent.y - oldCent.y) * alphaV }
          track.bbox = det.bbox || track.bbox
          track.centroid = newCent
          track.velocity = newVel
          track.lastSeen = Date.now()
          track.missing = 0
          track.gender = det.gender || track.gender
          track.ageGroup = det.ageGroup || track.ageGroup
          newTracks[track.id] = track
          matchedTracks.add(track.id)
          unmatchedDetections.delete(pair.detIdx)
        }
      }

      // Increase missing count for unmatched existing tracks and keep if still within limit
      for (const id of existingIds) {
        if (matchedTracks.has(id)) continue
        const track = trackedPersons.current[id]
        track.missing = (track.missing || 0) + 1
        if (track.missing <= TRACK_MAX_MISSING) {
          newTracks[id] = track
        }
      }

      // commit new tracks
      trackedPersons.current = newTracks

      // build aggregated counts from tracks (unique people)
      const trackList = Object.values(trackedPersons.current)
      const total = trackList.length
      const males = trackList.filter((t: any) => t.gender === 'male').length
      const females = trackList.filter((t: any) => t.gender === 'female').length
      const children = trackList.filter((t: any) => t.ageGroup === 'child').length
      const adults = trackList.filter((t: any) => t.ageGroup === 'adult').length

      // Use aggregated counts from unique tracks and smooth them
      smoothedCounts.current.total = smoothedCounts.current.total * (1 - SMOOTH_ALPHA) + total * SMOOTH_ALPHA
      smoothedCounts.current.males = smoothedCounts.current.males * (1 - SMOOTH_ALPHA) + males * SMOOTH_ALPHA
      smoothedCounts.current.females = smoothedCounts.current.females * (1 - SMOOTH_ALPHA) + females * SMOOTH_ALPHA
      smoothedCounts.current.children = smoothedCounts.current.children * (1 - SMOOTH_ALPHA) + children * SMOOTH_ALPHA
      smoothedCounts.current.adults = smoothedCounts.current.adults * (1 - SMOOTH_ALPHA) + adults * SMOOTH_ALPHA

      const avgTotal = Math.round(smoothedCounts.current.total)
      const avgMales = Math.round(smoothedCounts.current.males)
      const avgFemales = Math.round(smoothedCounts.current.females)
      const avgChildren = Math.round(smoothedCounts.current.children)
      const avgAdults = Math.round(smoothedCounts.current.adults)

      // Build synthetic detections based on tracked persons to preserve stable IDs
      const synthetic: any[] = []
      for (const t of trackList) {
        synthetic.push({ id: t.id, gender: t.gender, ageGroup: t.ageGroup, bbox: t.bbox })
      }
      while (synthetic.length < avgTotal) synthetic.push({ id: uuidv4(), gender: 'unknown', ageGroup: 'adult' })

      setDetectionResults(synthetic)

      // Report aggregated/smoothed detections to server via Socket.IO (socket-only)
      try {
        if (socketRef.current && socketRef.current.connected) {
          socketRef.current.emit('report-detections', { detections: synthetic })
        } else {
          // Socket not connected; we intentionally do not fallback to HTTP to avoid duplicate code path
          console.warn('Socket not connected: detection report skipped')
        }
      } catch (err) {
        console.error('Failed to report detections to server (socket):', err)
      }
    } catch (err) {
      console.error('Detection error:', err)
    } finally {
      setProcessingFrame(false)
    }
  }

  // Initialize Socket.IO client once on mount
  useEffect(() => {
    if (typeof window === 'undefined') return

    try {
      const path = '/api/socketio'
      const socket = io(window.location.origin, { path, transports: ['websocket', 'polling'] })
      socketRef.current = socket
      // expose for debugging/fallback checks
      ;(window as any).__io_socket = socket

      socket.on('connect', () => {
        console.log('Connected to socket server:', socket.id)
      })

      socket.on('detections-updated', (payload: any) => {
        // Update local detection results if desired (live updates from other clients)
        if (Array.isArray(payload?.detections)) {
          setDetectionResults(payload.detections)
        }
      })

      socket.on('history', (msg: any) => {
        // Optionally use history
        // console.log('Initial history received', msg)
      })

      return () => {
        try {
          socket.disconnect()
        } catch (e) {}
      }
    } catch (err) {
      console.warn('Socket init failed:', err)
    }
  }, [])

  // Draw overlays for detectionResults (bboxes + track ids)
  useEffect(() => {
    const draw = () => {
      if (!overlayRef.current || !videoRef.current) return
      const canvas = overlayRef.current
      const ctx = canvas.getContext('2d')
      const video = videoRef.current
      if (!ctx) return
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      for (const d of detectionResults) {
        const bbox = d.bbox || { x: 0, y: 0, width: 0, height: 0 }
        // assume bbox coordinates are in image space similar to canvas
        ctx.strokeStyle = '#00FF88'
        ctx.lineWidth = 2
        ctx.strokeRect(bbox.x, bbox.y, bbox.width, bbox.height)
        ctx.fillStyle = 'rgba(0,0,0,0.6)'
        ctx.fillRect(bbox.x, Math.max(0, bbox.y - 18), Math.min(200, bbox.width), 18)
        ctx.fillStyle = '#fff'
        const label = `${d.id ?? ''} ${d.gender ?? ''} ${Math.round((d.confidence ?? 1) * 100)}%`
        ctx.fillText(label, bbox.x + 4, Math.max(12, bbox.y - 4))
      }
    }

    draw()
  }, [detectionResults])

  // Set up frame capture interval (adjustable)
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null

    if (isStreaming && isDetecting) {
      interval = setInterval(captureFrame, captureIntervalMs)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isStreaming, isDetecting, captureFrame, captureIntervalMs])

  // Try to populate the device list when the component mounts
  useEffect(() => {
    // Some browsers will not expose device labels until permission is granted.
    // Calling enumerateDevices() will still return device ids (labels may be empty until allowed).
    if (typeof navigator !== 'undefined' && (navigator as any).mediaDevices && typeof (navigator as any).mediaDevices.enumerateDevices === 'function') {
      refreshVideoDevices()
    }
    // load smoothing from localStorage if present
    try {
      const saved = localStorage.getItem('pc:smoothAlpha')
      if (saved) setSmoothAlpha(Number(saved))
    } catch (e) {}
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop())
      }
    }
  }, [stream])

  const totalPeople = detectionResults.length
  const males = detectionResults.filter(d => d.gender === 'male').length
  const females = detectionResults.filter(d => d.gender === 'female').length
  const children = detectionResults.filter(d => d.ageGroup === 'child').length
  const adults = detectionResults.filter(d => d.ageGroup === 'adult').length

  // Filter out devices without a usable deviceId (some browsers return empty ids until permission is granted)
  const videoDevicesWithId = videoDevices.filter(d => d.deviceId && d.deviceId.trim() !== '')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Camera className="w-5 h-5" />
            Camera Feed
          </span>
          <div className="flex items-center gap-2">
            {isStreaming && (
              <Badge variant={isDetecting ? "default" : "secondary"}>
                {isDetecting ? "Detecting" : "Live"}
              </Badge>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Video Container */}
        <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          {/* hidden capture canvas used to grab frames */}
          <canvas
            ref={canvasRef}
            className="hidden"
          />
          {/* overlay canvas for drawing bboxes and track ids */}
          <canvas
            ref={overlayRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
          
          {!isStreaming && (
            <div className="absolute inset-0 flex items-center justify-center bg-muted">
              <div className="text-center space-y-2">
                <CameraOff className="w-12 h-12 mx-auto text-muted-foreground" />
                <p className="text-muted-foreground">
                  {source === 'webcam' ? 'Webcam not active' : 'NDI not connected'}
                </p>
              </div>
            </div>
          )}

          {processingFrame && (
            <div className="absolute top-4 right-4">
              <div className="bg-background/90 backdrop-blur-sm rounded-lg p-2">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  <span className="text-xs">Processing...</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="space-y-4">
          {source === 'webcam' && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Camera:</span>
              {videoDevicesWithId.length > 0 ? (
                <Select value={selectedDeviceId || undefined} onValueChange={(v) => setSelectedDeviceId(v)}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder={videoDevicesWithId[0]?.label || 'Select camera'} />
                  </SelectTrigger>
                  <SelectContent>
                    {videoDevicesWithId.map((d, i) => (
                      <SelectItem key={d.deviceId} value={d.deviceId}>
                        {d.label || `Camera ${i + 1}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="text-sm text-muted-foreground">No camera detected or permission required</div>
              )}

              <Button onClick={refreshVideoDevices} variant="outline" size="sm" className="ml-2">
                Refresh
              </Button>
            </div>
          )}
          {source === 'ndi' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">NDI Source:</span>
                <Button
                  onClick={scanNDISources}
                  variant="outline"
                  size="sm"
                  disabled={isScanningNDI}
                  className="flex items-center gap-2"
                >
                  {isScanningNDI ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Scanning...
                    </>
                  ) : (
                    <>
                      <Search className="w-3 h-3" />
                      Scan Sources
                    </>
                  )}
                </Button>
              </div>
              
              {ndiSources.length > 0 && (
                <Select value={ndiSource} onValueChange={onNDISourceChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select NDI source" />
                  </SelectTrigger>
                  <SelectContent>
                    {ndiSources.map((src) => (
                      <SelectItem key={src.url} value={src.url}>
                        <div className="flex items-center justify-between w-full">
                          <span>{src.name}</span>
                          <Badge 
                            variant={src.status === 'available' ? 'default' : 'secondary'}
                            className="ml-2"
                          >
                            {src.status}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              
              {ndiSource && (
                <div className="text-xs text-muted-foreground">
                  Connected to: {ndiSources.find(s => s.url === ndiSource)?.name || ndiSource}
                </div>
              )}
            </div>
          )}
          
          <div className="flex items-center gap-2">
            {!isStreaming ? (
              <Button onClick={startStream} className="flex items-center gap-2">
                <Play className="w-4 h-4" />
                Start {source === 'webcam' ? 'Webcam' : 'NDI'}
              </Button>
            ) : (
              <Button onClick={stopStream} variant="destructive" className="flex items-center gap-2">
                <Square className="w-4 h-4" />
                Stop
              </Button>
            )}
            
            {isStreaming && (
              <Button
                onClick={() => onDetectionChange(!isDetecting)}
                variant={isDetecting ? "default" : "outline"}
                className="flex items-center gap-2"
              >
                {isDetecting ? "Stop Detection" : "Start Detection"}
              </Button>
            )}
          </div>
        </div>

        {/* Error Display */}

        {/* Smoothing control */}
        <div className="flex items-center gap-4">
          <div className="w-32 text-sm">Smoothing</div>
          <div className="flex-1">
            <Slider
              value={[Math.round(smoothAlpha * 100)]}
              min={10}
              max={95}
              onValueChange={(vals: number[]) => {
                const v = (vals?.[0] ?? 60) / 100
                setSmoothAlpha(v)
                try { localStorage.setItem('pc:smoothAlpha', String(v)) } catch (e) {}
              }}
            />
          </div>
          <div className="w-12 text-sm text-right">{Math.round(smoothAlpha * 100)}%</div>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-sm w-32">Assignment</div>
          <Button size="sm" variant={useHungarian ? 'default' : 'outline'} onClick={() => setUseHungarian(!useHungarian)}>
            {useHungarian ? 'Hungarian ON' : 'Hungarian OFF'}
          </Button>
        </div>

        {/* Confidence & Capture interval controls */}
        <div className="flex items-center gap-4">
          <div className="w-36 text-sm">Min confidence</div>
          <div className="flex-1">
            <Slider
              value={[Math.round(minConfidence * 100)]}
              min={10}
              max={95}
              onValueChange={(vals: number[]) => setMinConfidence((vals?.[0] ?? 50) / 100)}
            />
          </div>
          <div className="w-12 text-sm text-right">{Math.round(minConfidence * 100)}%</div>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-36 text-sm">Capture interval</div>
          <div className="flex-1">
            <Slider
              value={[captureIntervalMs]}
              min={300}
              max={2000}
              onValueChange={(vals: number[]) => setCaptureIntervalMs(vals?.[0] ?? 1000)}
            />
          </div>
          <div className="w-16 text-sm text-right">{captureIntervalMs}ms</div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <AlertCircle className="w-4 h-4 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        {/* Detection Results */}
        {isDetecting && detectionResults.length > 0 && (
          <div className="space-y-3">
            <h4 className="font-medium">Detection Results</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-muted rounded-lg p-3 text-center">
                <div className="text-2xl font-bold">{totalPeople}</div>
                <div className="text-xs text-muted-foreground">Total</div>
              </div>
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{males}</div>
                <div className="text-xs text-muted-foreground">Males</div>
              </div>
              <div className="bg-pink-50 dark:bg-pink-900/20 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-pink-600 dark:text-pink-400">{females}</div>
                <div className="text-xs text-muted-foreground">Females</div>
              </div>
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">{children}</div>
                <div className="text-xs text-muted-foreground">Children</div>
              </div>
            </div>
          </div>
        )}

        {/* Processing Progress */}
        {processingFrame && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Processing frame...</span>
              <span>AI Detection</span>
            </div>
            <Progress value={66} className="h-2" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}