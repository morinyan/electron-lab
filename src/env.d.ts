import type { LabBridge } from '../shared/contracts';
declare global {
  interface Window {
    electronLab?: LabBridge;
  }
}
export {};
