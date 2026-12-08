import { EventEmitter } from 'events';

export const eventBus = new EventEmitter();
export type EventPayload = { type: string; payload: any; timestamp: number };

export function emitEvent(type: string, payload: any) {
  const evt: EventPayload = { type, payload, timestamp: Date.now() };
  eventBus.emit('event', evt);
  eventBus.emit(type, evt);
}