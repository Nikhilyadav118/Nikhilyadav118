import { EventEmitter } from "node:events";
import type { ActivityType } from "@prisma/client";

type RealtimeEvent = {
  hostelId: string;
  type: string;
  payload?: unknown;
};

class HostelBus extends EventEmitter {
  emitHostel(event: RealtimeEvent) {
    this.emit(`hostel:${event.hostelId}`, event);
    this.emit("global", event);
  }
}

export const bus = new HostelBus();
bus.setMaxListeners(200);

export function subscribeHostel(hostelId: string, listener: (e: RealtimeEvent) => void) {
  const key = `hostel:${hostelId}`;
  bus.on(key, listener);
  return () => bus.off(key, listener);
}

export type ActivityInput = {
  hostelId: string;
  type: ActivityType;
  message: string;
  actorId?: string | null;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
};
