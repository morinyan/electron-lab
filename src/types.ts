import type { LabResult, Note, Workspace } from '../shared/contracts';
export type Page =
  | 'dashboard'
  | 'lessons'
  | 'hybrid'
  | 'business'
  | 'businessLab'
  | 'products'
  | 'notes'
  | 'tasks'
  | 'files'
  | 'windows'
  | 'system'
  | 'events'
  | 'updates'
  | 'diagnostics'
  | 'settings';
export type RunAction = (
  action: string,
  payload?: Record<string, unknown>,
  quiet?: boolean,
) => Promise<LabResult>;
export interface PageProps {
  workspace: Workspace;
  save: (patch: Partial<Workspace>) => void;
  upsertNote: (note: Note, mode?: 'create' | 'update') => Promise<LabResult<Workspace>>;
  deleteNote: (id: string) => Promise<LabResult<Workspace>>;
  requestedNoteId?: string;
  run: RunAction;
  navigate: (page: Page, lessonId?: string) => void;
}
