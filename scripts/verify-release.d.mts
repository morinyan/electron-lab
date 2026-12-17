import type { RepositoryIdentity } from './release-policy.mjs';
export interface UpdateMetadata {
  version: string;
  files: { url: string; sha512: string; size?: number }[];
  path?: string;
  sha512?: string;
  releaseDate?: string;
}
export interface ReleaseManifest {
  schemaVersion: 1;
  version: string;
  platform: string;
  arch: string;
  signingMode: string;
  repository: RepositoryIdentity;
  files: { name: string; bytes: number; sha256: string }[];
}
export function validateMetadata(
  text: string,
  options: {
    version: string;
    platform: string;
    arch: string;
    arches?: string[];
    directory: string;
  },
): Promise<UpdateMetadata>;
export function verifyRelease(options: {
  root?: string;
  directory?: string;
  platform: string;
  arch: string;
  version?: string;
  signingMode?: string;
  stage?: string;
}): Promise<ReleaseManifest>;
