const io = require('socket.io-client');

const url = 'http://localhost:3000';
const socket = io(url, { path: '/api/socketio', reconnectionDelayMax: 10000 });

socket.on('connect', () => {
  console.log('TEST: connected, socket id=', socket.id);

  const payload = {
    detections: [
      {
        id: 'test-1',
        bbox: [10, 20, 110, 220],
        gender: 'male',
        ageGroup: 'adult',
        confidence: 0.95
      }
    ],
    source: 'script-test',
    timestamp: Date.now()
  };

  console.log('TEST: emitting report-detections payload:', payload);
  socket.emit('report-detections', payload);
});

socket.on('connect_error', (err) => {
  console.error('TEST: connect_error', err);
  process.exit(1);
});

socket.on('detections-updated', (msg) => {
  try {
    console.log('TEST: received detections-updated from server:', JSON.stringify(msg).slice(0, 1000));
  } catch (e) {
    console.log('TEST: received detections-updated');
  }
});

socket.on('disconnect', (reason) => {
  console.log('TEST: disconnected, reason=', reason);
});

// Close after a short delay
setTimeout(() => {
  console.log('TEST: closing socket and exiting');
  try { socket.close(); } catch {}
  process.exit(0);
}, 3000);
