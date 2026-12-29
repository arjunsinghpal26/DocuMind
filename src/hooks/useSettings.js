import { useState } from 'react';
import { DEFAULT_SETTINGS } from '../config.js';

const KEY = 'documind-settings';

function load() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Settings stay in this browser. They are only ever sent to the AI provider you choose. */
export function useSettings() {
  const [settings, setSettings] = useState(load);
  const save = (next) => {
    setSettings(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // storage is blocked: settings last until the page closes
    }
  };
  return [settings, save];
}
