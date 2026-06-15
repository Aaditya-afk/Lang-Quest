export type MemberRole = "leader" | "member";

export interface SessionMember {
  id: string;
  displayName: string;
  role: MemberRole;
  connected: boolean;
}

export interface Session {
  id: string;
  code: string; // human friendly join code
  createdAt: number;
  members: SessionMember[];
  state: "lobby" | "quest" | "arena" | "shadow";
}

export type GameEventType =
  | "session.create"
  | "session.join"
  | "session.leave"
  | "quest.lock"
  | "arena.tick"
  | "speech.partial"
  | "speech.final";

export interface GameEvent<T = unknown> {
  id: string;
  type: GameEventType;
  ts: number;
  payload: T;
}
