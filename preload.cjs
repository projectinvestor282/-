const { contextBridge, ipcRenderer } = require('electron');
const apiToken = process.argv.find(arg => arg.startsWith('--stockmind-api-token='))?.slice('--stockmind-api-token='.length) || '';

contextBridge.exposeInMainWorld('StockMindDb', Object.freeze({
  apiToken,
  loadState: () => ipcRenderer.sendSync('stockmind:db-load'),
  saveState: (state) => {
    const json = JSON.stringify(state);
    if (json.length > 40 * 1024 * 1024) throw new RangeError('Local database state exceeds the 40 MB safety limit');
    return ipcRenderer.sendSync('stockmind:db-save', json);
  },
  clearState: () => ipcRenderer.sendSync('stockmind:db-clear'),
  status: () => ipcRenderer.sendSync('stockmind:db-status'),
  getProviderKeyStatus: () => ipcRenderer.invoke('stockmind:provider-key-status'),
  setProviderApiKey: (value) => {
    if (value !== null && typeof value !== 'string') throw new TypeError('API key must be text or null');
    if (typeof value === 'string' && value.length > 128) throw new RangeError('API key is too long');
    return ipcRenderer.invoke('stockmind:provider-key-set', value);
  },
  onNewsUpdated: callback => {
    if (typeof callback !== 'function') throw new TypeError('callback required');
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('stockmind:news-updated', listener);
    return () => ipcRenderer.removeListener('stockmind:news-updated', listener);
  },
  onFxUpdated: callback => {
    if (typeof callback !== 'function') throw new TypeError('callback required');
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('stockmind:fx-updated', listener);
    return () => ipcRenderer.removeListener('stockmind:fx-updated', listener);
  },
  onMonitorUpdated: callback => {
    if (typeof callback !== 'function') throw new TypeError('callback required');
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('stockmind:monitor-updated', listener);
    return () => ipcRenderer.removeListener('stockmind:monitor-updated', listener);
  },
  onServiceStatus: callback => {
    if (typeof callback !== 'function') throw new TypeError('callback required');
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('stockmind:service-status', listener);
    return () => ipcRenderer.removeListener('stockmind:service-status', listener);
  }
}));
