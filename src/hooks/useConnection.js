import { useCallback, useEffect, useRef, useState } from 'react';
import { testConnection } from '../lib/connection.js';
import { isModelReady } from '../lib/models.js';

/**
 * Is the saved AI provider answering?
 * state: 'unset' (nothing chosen yet), 'checking', 'online' or 'offline'
 */
export function useConnection(settings) {
  const ready = isModelReady(settings);
  const [result, setResult] = useState({ state: 'checking', message: null });
  const latest = useRef(0);

  const check = useCallback(async () => {
    const run = ++latest.current; // ignore the answer of an older check
    if (!ready) return setResult({ state: 'unset', message: null });
    setResult({ state: 'checking', message: null });
    try {
      const { models } = await testConnection(settings);
      if (run !== latest.current) return;
      const missing = settings.provider === 'ollama' && !models.some((m) => m === settings.ollamaModel || m === `${settings.ollamaModel}:latest`);
      setResult(
        missing
          ? { state: 'offline', message: `Ollama does not have ${settings.ollamaModel}. Choose another model in Settings.` }
          : { state: 'online', message: null },
      );
    } catch (error) {
      if (run === latest.current) setResult({ state: 'offline', message: error.message });
    }
  }, [settings, ready]);

  useEffect(() => {
    check();
  }, [check]);

  return { ...result, check };
}
