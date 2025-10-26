# People Counter Application

A comprehensive people counting application with real-time gender and age detection capabilities, supporting both webcam and NDI camera sources.

## Features

### 🎥 Camera Sources
- **Webcam Support**: Direct access to device cameras
- **NDI Support**: Network Device Interface for professional video sources
- **NDI Discovery**: Automatic scanning and selection of available NDI sources on the network

### 👥 People Detection
- **Real-time Detection**: Live people counting from camera feeds
- **Gender Classification**: Male/Female detection
- **Age Group Detection**: Adult vs Children classification
- **Confidence Scoring**: Detection confidence levels

### 📊 Analytics Dashboard
- **Live Statistics**: Real-time count displays
- **Historical Data**: Trend analysis and peak detection
- **Demographics**: Gender and age distribution
- **Session Tracking**: Detection duration and timing

### 🎨 User Interface
- **Responsive Design**: Works on desktop and mobile devices
- **Dark/Light Theme**: Modern UI with theme support
- **Real-time Updates**: Live status indicators
- **Error Handling**: Clear error messages and recovery

## How to Use

### Webcam Mode
1. Select "Webcam" from the camera source dropdown
2. Click "Start Webcam" to activate your device camera
3. Click "Start Detection" to begin people counting
4. View real-time results in the dashboard

### NDI Mode
1. Select "NDI Source" from the camera source dropdown
2. Click "Scan Sources" to discover available NDI cameras on your network
3. Select a source from the dropdown list
4. Click "Start NDI" to connect to the selected source
5. Click "Start Detection" to begin people counting

## Technology Stack

- **Frontend**: Next.js 15 with TypeScript
- **UI Components**: shadcn/ui with Tailwind CSS
- **AI Detection**: ZAI Web Dev SDK for computer vision
- **Real-time**: WebSocket support for live updates
- **State Management**: React hooks and local state

## API Endpoints

### POST /api/detect-people
Analyzes images for people detection with gender and age classification.

**Request:**
```json
{
  "image": "base64-encoded-image-data"
}
```

**Response:**
```json
{
  "detections": [
    {
      "id": "person-1",
      "confidence": 0.85,
      "gender": "male",
      "ageGroup": "adult",
      "bbox": {"x": 100, "y": 150, "width": 80, "height": 200}
    }
  ],
  "timestamp": "2024-01-01T12:00:00Z",
  "totalCount": 1
}
```

### GET /api/stats
Returns current statistics and historical data.

### GET /api/placeholder/[width]/[height]
Provides placeholder images for NDI demo purposes.

## Development

### Installation
```bash
npm install
```

### Development Server
```bash
npm run dev
```

### Linting
```bash
npm run lint
```

## Notes

- **NDI Integration**: Currently uses simulated NDI sources for demonstration. In production, integrate with NDI.js or similar libraries for actual NDI connectivity.
- **AI Detection**: Uses ZAI Web Dev SDK for people detection. Fallback demo data is provided when AI services are unavailable.
- **Privacy**: All image processing is done locally. No video data is stored or transmitted externally.
- **Performance**: Frame processing is limited to 1 FPS to balance accuracy with performance.

## Browser Support

- Chrome 88+
- Firefox 85+
- Safari 14+
- Edge 88+

## Permissions

The application requires:
- Camera access for webcam mode
- Network access for NDI discovery
- Local storage for statistics (optional)