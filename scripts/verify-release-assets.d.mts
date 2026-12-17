export const PROVENANCE_BUNDLE: 'provenance.sigstore.json';
export function attestationArguments(
  asset: string,
  options: {
    directory: string;
    repository: string;
    sourceRef: string;
    sourceDigest?: string;
  },
): string[];
export function verifyReleaseAssets(options: {
  directory?: string;
  repository: string;
  verifyAttestation?: boolean;
  sourceRef?: string;
  sourceDigest?: string;
  verify?: (args: string[]) => Promise<unknown>;
}): Promise<{
  version: string;
  repository: { owner: string; repo: string };
  subjects: string[];
  attestationVerified: boolean;
}>;
