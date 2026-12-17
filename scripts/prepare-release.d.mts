import type { RepositoryIdentity } from './release-policy.mjs';
export interface PreparedRelease {
  version: string;
  tag: string;
  repository: RepositoryIdentity;
  ref?: string;
  marker: { schemaVersion: 1; owner: string; repo: string; macSigned: boolean; channel: 'stable' };
}
export function prepareRelease(options?: {
  root?: string;
  tag?: string;
  platform?: string;
  signingMode?: string;
  validateOnly?: boolean;
  sourceOnly?: boolean;
  sourceRef?: string;
  env?: Record<string, string | undefined>;
}): Promise<PreparedRelease>;
