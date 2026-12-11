import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';

export type RealtimeEventType = 'notification' | 'message' | 'booking_update';

export interface RealtimePayload {
  userId: string;
  event: RealtimeEventType;
  data: Record<string, unknown>;
}

/**
 * In-process event bus backing Server-Sent Events (SSE) for real-time
 * notifications, chat messages, and booking lifecycle updates.
 */
@Injectable()
export class RealtimeEventsService {
  private readonly stream$ = new Subject<RealtimePayload>();

  emitToUser(
    userId: string,
    event: RealtimeEventType,
    data: Record<string, unknown>,
  ) {
    this.stream$.next({ userId, event, data });
  }

  subscribeForUser(userId: string): Observable<MessageEvent> {
    return this.stream$.asObservable().pipe(
      filter((payload) => payload.userId === userId),
      map((payload) => ({
        type: payload.event,
        data: {
          ...payload.data,
          timestamp: new Date().toISOString(),
        },
      })),
    );
  }
}
