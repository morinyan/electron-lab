/** Serializable business-lab DTOs. These never expose a filesystem path or arbitrary tool. */
export type BusinessPeer = 'alice' | 'bob';
export type BusinessMessageStatus = 'queued' | 'delivered' | 'read';
export interface BusinessMessage {
  id: string;
  clientId: string;
  sequence: number;
  from: BusinessPeer;
  to: BusinessPeer;
  text: string;
  sentAt: string;
  status: BusinessMessageStatus;
  deliveredAt?: string;
  readAt?: string;
}
export interface BusinessSheet {
  /** Exactly five rows and six columns, containing text or a formula, never executable code. */
  cells: string[][];
  revision: number;
  updatedAt: string;
}
export interface BusinessEditor {
  title: string;
  text: string;
  revision: number;
  updatedAt: string;
}
export interface BusinessEditorVersion extends BusinessEditor {
  id: string;
}
export interface BusinessBookmark {
  id: string;
  title: string;
  url: string;
  updatedAt: string;
}
export interface BusinessCalendarEvent {
  id: string;
  uid: string;
  title: string;
  /** ISO 8601 instants; the service normalizes them to UTC. */
  start: string;
  end: string;
  description: string;
  revision: number;
  updatedAt: string;
}
export interface BusinessChatState {
  peer: BusinessPeer | null;
  messages: BusinessMessage[];
  onlinePeers: BusinessPeer[];
}
export interface BusinessChatEvent {
  kind: 'message' | 'receipt' | 'presence';
  message?: BusinessMessage;
  onlinePeers?: BusinessPeer[];
}
export type BusinessTerminalCommand = 'help' | 'version' | 'date' | 'list-workspace';
export interface BusinessTerminalResult {
  jobId: string;
  command: BusinessTerminalCommand;
  label: '受限诊断终端';
  stdout: string;
  stderr: string;
  durationMs: number;
  exitCode: 0;
}
export interface BusinessAgentStep {
  id: string;
  title: string;
  detail: string;
}
export interface BusinessAgentPlan {
  id: string;
  steps: BusinessAgentStep[];
  summary: string;
  noteTitle: string;
  noteBody: string;
  expiresAt: string;
  status: 'planned' | 'running' | 'completed' | 'cancelled' | 'failed';
}
/** Renderer view. Chat bodies are included only after this window has joined one local peer. */
export interface BusinessState {
  schemaVersion: 1;
  revision: number;
  updatedAt: string;
  sheet: BusinessSheet;
  editor: BusinessEditor;
  bookmarks: BusinessBookmark[];
  calendar: BusinessCalendarEvent[];
  chat: BusinessChatState;
  terminal: { label: '受限诊断终端'; commands: BusinessTerminalCommand[] };
}
/** Main-process persistence, separate from the original workspace.json schema. */
export interface BusinessData {
  schemaVersion: 1;
  revision: number;
  updatedAt: string;
  sheet: BusinessSheet;
  editor: BusinessEditor & { history: BusinessEditorVersion[] };
  bookmarks: BusinessBookmark[];
  calendar: BusinessCalendarEvent[];
  messages: BusinessMessage[];
  nextMessageSequence: number;
}
export const BUSINESS_ACTIONS = [
  'business.get',
  'business.sheet.save',
  'business.editor.save',
  'business.editor.history',
  'business.bookmarks.save',
  'business.bookmarks.remove',
  'business.calendar.save',
  'business.calendar.remove',
  'business.calendar.export',
  'business.calendar.remind',
  'business.chat.join',
  'business.chat.send',
  'business.chat.ack',
  'business.chat.leave',
  'business.terminal.run',
  'business.terminal.cancel',
  'business.agent.plan',
  'business.agent.run',
  'business.agent.cancel',
] as const;
export type BusinessAction = (typeof BUSINESS_ACTIONS)[number];
