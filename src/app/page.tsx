'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Camera, Users, User, UserCheck, AlertCircle } from 'lucide-react'
import CameraFeed from '@/components/CameraFeed'
import StatsDashboard from '@/components/StatsDashboard'

export default function Home() {
  const [cameraSource, setCameraSource] = useState<'webcam' | 'ndi'>('webcam')
  const [isDetecting, setIsDetecting] = useState(false)
  const [ndiSource, setNdiSource] = useState('')

  const handleNDISourceChange = (source: string) => {
    setNdiSource(source)
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">People Counter</h1>
          <p className="text-muted-foreground">
            Real-time people counting with gender and age detection
          </p>
        </div>

        {/* Camera Source Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="w-5 h-5" />
              Camera Source
            </CardTitle>
            <CardDescription>
              Select your camera source for people detection
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <Select value={cameraSource} onValueChange={(value: 'webcam' | 'ndi') => setCameraSource(value)}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="Select camera source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="webcam">Webcam</SelectItem>
                  <SelectItem value="ndi">NDI Source</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                People Detection
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1">
                <User className="w-3 h-3" />
                Gender Detection
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1">
                <UserCheck className="w-3 h-3" />
                Age Detection
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Camera Feed */}
          <div className="lg:col-span-2">
            <CameraFeed
              source={cameraSource}
              ndiSource={ndiSource}
              isDetecting={isDetecting}
              onDetectionChange={setIsDetecting}
              onNDISourceChange={handleNDISourceChange}
            />
          </div>

          {/* Stats Dashboard */}
          <div className="lg:col-span-1">
            <StatsDashboard isDetecting={isDetecting} />
          </div>
        </div>

        {/* Info Section */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>
                  <strong>Webcam:</strong> Uses your device's built-in or connected camera
                </p>
                <p>
                  <strong>NDI:</strong> Network Device Interface - scan and select from available NDI sources on your network
                </p>
                <p>
                  The system detects people in real-time and categorizes them by gender and age group (adults vs children)
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}