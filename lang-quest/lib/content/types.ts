import type { CNFGrammar } from "@/lib/formal/cfg";

export interface RoomScene {
  setting: string;
  npc: { name: string; avatar: string };
}

export interface RoomDialogExample {
  target: string;
  hint?: string;
}

export interface RoomDialog {
  id: string;
  npc_prompt: string;
  examples: RoomDialogExample[];
  explain?: string;
}

export interface RoomXP {
  base: number;
  bonus?: Record<string, number>;
}

export interface RoomContent {
  id: string;
  title: string;
  scene: RoomScene;
  xp: RoomXP;
  badges: string[];
  dfa_micro_checkers: Array<{ id: string; description: string }>;
  cfg_cnf: CNFGrammar;
  dialogs: RoomDialog[];
}
