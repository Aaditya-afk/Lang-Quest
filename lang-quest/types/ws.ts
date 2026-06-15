// WebSocket message types for LangQuest

export type ServerEventBase = { type: string; ts?: number };

export type HelloEvent = ServerEventBase & { type: "hello"; payload?: { msg: string } };
export type JoinedEvent = ServerEventBase & { type: "joined"; payload: { room: string } };
export type LeftEvent = ServerEventBase & { type: "left"; payload: { room: string } };
export type PingEvent = ServerEventBase & { type: "ping"; payload?: { t: number } };
export type PongEvent = ServerEventBase & { type: "pong"; payload?: { t: number } };
export type RoomBroadcastEvent = ServerEventBase & { type: "event"; payload: Record<string, any> };
export type ErrorEvent = ServerEventBase & { type: "error"; payload: { reason: string } };
export type AckEvent = ServerEventBase & { type: "ack"; payload: { id: string } };

export type S2CEvent =
  | HelloEvent
  | JoinedEvent
  | LeftEvent
  | PingEvent
  | PongEvent
  | RoomBroadcastEvent
  | ErrorEvent
  | AckEvent;

export type ClientEventBase = { type: string; id?: string };
export type JoinEvent = ClientEventBase & { type: "join"; room: string; name?: string };
export type LeaveEvent = ClientEventBase & { type: "leave" };
export type ClientPingEvent = ClientEventBase & { type: "ping"; t: number };
export type ClientBroadcastEvent = ClientEventBase & { type: "broadcast"; payload: Record<string, any> };

export type C2SEvent = JoinEvent | LeaveEvent | ClientPingEvent | ClientBroadcastEvent;
