'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Users, User, UserCheck, TrendingUp, Clock, Activity } from 'lucide-react'

interface DetectionStats {
  totalPeople: number
  males: number
  females: number
  children: number
  adults: number
  peakCount: number
  averageCount: number
  detectionTime: string
}

interface StatsDashboardProps {
  isDetecting: boolean
}

export default function StatsDashboard({ isDetecting }: StatsDashboardProps) {
  const [stats, setStats] = useState<DetectionStats>({
    totalPeople: 0,
    males: 0,
    females: 0,
    children: 0,
    adults: 0,
    peakCount: 0,
    averageCount: 0,
    detectionTime: ''
  })

  const [historicalData, setHistoricalData] = useState<number[]>([])
  const [sessionDuration, setSessionDuration] = useState(0)

  // Update session duration
  useEffect(() => {
    let interval: NodeJS.Timeout
    
    if (isDetecting) {
      interval = setInterval(() => {
        setSessionDuration(prev => prev + 1)
      }, 1000)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isDetecting])

  // Fetch stats from API
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch('/api/stats')
        if (response.ok) {
          const data = await response.json()
          setStats(data)
          setHistoricalData(data.historicalData || [])
        }
      } catch (error) {
        console.error('Failed to fetch stats:', error)
      }
    }

    if (isDetecting) {
      fetchStats()
      const interval = setInterval(fetchStats, 5000) // Update every 5 seconds
      return () => clearInterval(interval)
    }
  }, [isDetecting])

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const malePercentage = stats.totalPeople > 0 ? (stats.males / stats.totalPeople) * 100 : 0
  const femalePercentage = stats.totalPeople > 0 ? (stats.females / stats.totalPeople) * 100 : 0
  const childPercentage = stats.totalPeople > 0 ? (stats.children / stats.totalPeople) * 100 : 0

  return (
    <div className="space-y-4">
      {/* Current Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Live Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Detection Status</span>
            <Badge variant={isDetecting ? "default" : "secondary"}>
              {isDetecting ? "Active" : "Inactive"}
            </Badge>
          </div>
          
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Session Duration</span>
            <span className="font-mono text-sm">{formatDuration(sessionDuration)}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Last Detection</span>
            <span className="text-sm">{stats.detectionTime || 'Never'}</span>
          </div>
        </CardContent>
      </Card>

      {/* Current Counts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Current Count
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center">
            <div className="text-4xl font-bold">{stats.totalPeople}</div>
            <div className="text-sm text-muted-foreground">People Detected</div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full" />
                Males
              </span>
              <span>{stats.males}</span>
            </div>
            {malePercentage > 0 && (
              <Progress value={malePercentage} className="h-2" />
            )}

            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 bg-pink-500 rounded-full" />
                Females
              </span>
              <span>{stats.females}</span>
            </div>
            {femalePercentage > 0 && (
              <Progress value={femalePercentage} className="h-2" />
            )}

            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full" />
                Children
              </span>
              <span>{stats.children}</span>
            </div>
            {childPercentage > 0 && (
              <Progress value={childPercentage} className="h-2" />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Statistics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Statistics
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{stats.peakCount}</div>
              <div className="text-xs text-muted-foreground">Peak Count</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{stats.averageCount.toFixed(1)}</div>
              <div className="text-xs text-muted-foreground">Average</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm text-muted-foreground">Historical Trend</div>
            <div className="flex items-end gap-1 h-16">
              {historicalData.slice(-10).map((count, index) => (
                <div
                  key={index}
                  className="flex-1 bg-primary rounded-t-sm"
                  style={{
                    height: `${Math.max(10, (count / Math.max(...historicalData, 1)) * 100)}%`
                  }}
                />
              ))}
            </div>
            <div className="text-xs text-muted-foreground text-center">
              Last 10 readings
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Demographics Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="w-5 h-5" />
            Demographics
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <div className="text-lg font-semibold">{stats.adults}</div>
              <div className="text-xs text-muted-foreground">Adults</div>
            </div>
            <div>
              <div className="text-lg font-semibold">{stats.children}</div>
              <div className="text-xs text-muted-foreground">Children</div>
            </div>
          </div>

          {stats.totalPeople > 0 && (
            <div className="pt-2 border-t">
              <div className="text-xs text-muted-foreground space-y-1">
                <div>Gender Ratio: {malePercentage.toFixed(0)}% M / {femalePercentage.toFixed(0)}% F</div>
                <div>Age Distribution: {((stats.adults / stats.totalPeople) * 100).toFixed(0)}% Adults</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}