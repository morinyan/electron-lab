export interface ReleaseTarget {
  platform: 'mac' | 'win' | 'linux';
  arch: 'x64' | 'arm64';
  runner?: string;
}
export interface RepositoryIdentity {
  owner: string;
  repo: string;
}
export const RELEASE_TARGETS: ReleaseTarget[];
export const STABLE_VERSION: RegExp;
export function assertReleaseTag(tag: string, version: string): string;
export function parseRepository(repository: unknown): RepositoryIdentity;
export function readProject(
  root?: string,
): Promise<{ version: string; repository: RepositoryIdentity }>;
export function signingPolicy(
  mode?: string,
  env?: Record<string, string | undefined>,
  platform?: string,
): { macSigned: boolean; signingMode: string };
export function shaFile(filename: string, algorithm?: string, encoding?: string): Promise<string>;
export function targetPolicy(platform: string, arch: string): ReleaseTarget;
export function metadataName(platform: string, arch: string): string;
export function installerNames(version: string, platform: string, arch: string): string[];
export function linuxArtifactOptions(
  version: string,
  arch: string,
): { appImage: { artifactName: string }; deb: { artifactName: string } };
