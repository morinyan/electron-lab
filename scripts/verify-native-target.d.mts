export interface NativeTargetOptions {
  root?: string;
  platform?: string;
  arch?: string;
  electronVersion?: string;
}
export interface VerifiedNativeTarget {
  platform: 'darwin' | 'win32' | 'linux';
  arch: 'x64' | 'arm64';
  nodeApiVersion: 8;
  electronTarget: string;
  binaryPath: string;
  binarySha256: string;
  sourceSha256: string;
}
export function verifyNativeTarget(options?: NativeTargetOptions): Promise<VerifiedNativeTarget>;
