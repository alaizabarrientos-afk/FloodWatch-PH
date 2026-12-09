import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, loadToken, saveToken, setToken, setOnUnauthorized } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState(null);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState(null);

  const logout = useCallback(async () => {
    setToken(null);
    await saveToken(null);
    setUser(null);
  }, []);

  const boot = useCallback(async () => {
    setBooting(true);
    setBootError(null);
    try {
      setConfig(await api('/config'));
      const t = await loadToken();
      if (t) {
        setToken(t);
        try { setUser((await api('/auth/me')).user); } catch (e) { setToken(null); await saveToken(null); }
      }
    } catch (e) {
      setBootError(e.message);
    }
    setBooting(false);
  }, []);

  useEffect(() => { setOnUnauthorized(logout); boot(); }, [boot, logout]);

  const login = useCallback(async data => {
    setToken(data.token);
    await saveToken(data.token);
    setUser(data.user);
  }, []);

  return <Ctx.Provider value={{ user, config, booting, bootError, boot, login, logout }}>{children}</Ctx.Provider>;
}
