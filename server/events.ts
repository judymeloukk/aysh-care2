/**
 * In-process domain events. Services publish after commit; the realtime layer (Socket.IO) and the dashboard
 * subscribe. Keeps services free of any WebSocket code.
 */
import { EventEmitter } from "node:events";
import type { OrderStatus } from "./generated/prisma/enums";

export interface DomainEvents {
  "order.created": { orderId: number; userId: number; orderNumber: string; status: OrderStatus; total: string };
  "order.status": { orderId: number; userId: number; orderNumber: string; status: OrderStatus; note: string | null };
  "prescription.pending": { orderId: number; orderNumber: string };
  "stock.low": { productId: number; name: string; qty: number; level: number };
}

class TypedBus {
  private emitter = new EventEmitter();
  constructor() {
    this.emitter.setMaxListeners(50);
  }
  emit<K extends keyof DomainEvents>(event: K, payload: DomainEvents[K]): void {
    this.emitter.emit(event, payload);
  }
  on<K extends keyof DomainEvents>(event: K, listener: (payload: DomainEvents[K]) => void): () => void {
    this.emitter.on(event, listener);
    return () => this.emitter.off(event, listener);
  }
}

export const events = new TypedBus();
