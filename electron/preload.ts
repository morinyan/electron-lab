import { contextBridge, ipcRenderer } from 'electron';
import type { LabBridge, LabEvent, LabResult } from '../shared/contracts';

const bridge: LabBridge = {
  invoke: <T = unknown>(action: string, payload: Record<string, unknown> = {}) =>
    ipcRenderer.invoke('lab:invoke', action, payload) as Promise<LabResult<T>>,
  onEvent(listener: (event: LabEvent) => void) {
    if (typeof listener !== 'function') throw new TypeError('listener must be a function');
    const wrapped = (_event: Electron.IpcRendererEvent, event: LabEvent) => listener(event);
    ipcRenderer.on('lab:event', wrapped);
    return () => ipcRenderer.removeListener('lab:event', wrapped);
  },
  platform: process.platform,
  versions: {
    electron: process.versions.electron ?? '',
    chrome: process.versions.chrome ?? '',
    node: process.versions.node ?? '',
  },
};
contextBridge.exposeInMainWorld('electronLab', bridge);
