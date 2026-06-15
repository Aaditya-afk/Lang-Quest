import type { RoomContent } from "@/lib/content/types";
import cafe from "@/content/rooms/cafe.json";
import metro from "@/content/rooms/metro.json";
import ticket from "@/content/rooms/ticket_counter.json";

const ROOMS = [cafe, metro, ticket] as unknown as RoomContent[];

export function listRooms(): Pick<RoomContent, "id" | "title" | "scene">[] {
  return ROOMS.map(r => ({ id: r.id, title: r.title, scene: r.scene }));
}

export function getRoomById(id: string): RoomContent | undefined {
  return ROOMS.find(r => r.id === id);
}
