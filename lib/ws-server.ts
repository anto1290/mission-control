import { WebSocketServer, WebSocket } from 'ws';
import { eventBus, EventPayload } from './event-bus';

const wss = new WebSocketServer({ port: 3001 });

wss.on('connection', (ws) => {
  console.log('[WS] Client connected');
  const handler = (evt: EventPayload) => ws.send(JSON.stringify(evt));
  eventBus.on('event', handler);
  ws.on('close', () => eventBus.off('event', handler));
});

console.log('[WS] Event bus listening on ws://localhost:3001');