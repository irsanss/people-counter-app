'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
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
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string>('')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [detectionResults, setDetectionResults] = useState<any[]>([])
  const [processingFrame, setProcessingFrame] = useState(false)
  const [ndiSources, setNdiSources] = useState<NDISource[]>([])
  const [isScanningNDI, setIsScanningNDI] = useState(false)

  const startWebcam = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      })
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream
        setStream(mediaStream)
        setIsStreaming(true)
        setError('')
      }
    } catch (err) {
      setError('Failed to access webcam. Please ensure camera permissions are granted.')
      console.error('Webcam error:', err)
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
    
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    
    // Convert to base64 for API call
    const imageData = canvas.toDataURL('image/jpeg', 0.8)
    
    // Send to detection API
    detectPeople(imageData)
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
      setDetectionResults(results.detections || [])
    } catch (err) {
      console.error('Detection error:', err)
    } finally {
      setProcessingFrame(false)
    }
  }

  // Set up frame capture interval
  useEffect(() => {
    let interval: NodeJS.Timeout
    
    if (isStreaming && isDetecting) {
      interval = setInterval(captureFrame, 1000) // Capture every second
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isStreaming, isDetecting, captureFrame])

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
          <canvas
            ref={canvasRef}
            className="hidden"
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