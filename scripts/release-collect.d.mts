import type { RepositoryIdentity } from './release-policy.mjs';
import type { UpdateMetadata } from './verify-release.mjs';
export function mergeMetadata(infos: UpdateMetadata[], version: string): UpdateMetadata;
export function collectRelease(options: {
  root?: string;
  directory: string;
  output: string;
  targets?: { platform: string; arch: string }[];
  sourceRef?: string;
}): Promise<{
  schemaVersion: 1;
  version: string;
  repository: RepositoryIdentity;
  sourceRef?: string;
  targets: { platform: string; arch: string; signingMode: string; files: string[] }[];
}>;
