import { createContext, useContext, useState, type FC, type ReactNode } from 'react';
import type { User } from '../types/team';
import { mockUsers } from '../data/mockData';

// TODO: replace entirely once Spring Boot exists — this is a workspace
// switch, not real authentication. There's no password store; DEMO_LOGIN
// (the HTML's own flag, on by default with known passwords, and its own
// comment saying to turn it off before real use) accepts anything for a
// user whose pinHash is already 'set', and routes anyone whose pinHash is
// null through the force-change screen first.
const DEMO_LOGIN = true;

interface AuthContextValue {
  currentUser: User | null;
  login: (username: string, password: string) => { ok: true } | { ok: false; error: string };
  logout: () => void;
  completeForceChange: (newPassword: string, confirm: string) => { ok: true } | { ok: false; error: string };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>(mockUsers);

  const login: AuthContextValue['login'] = (username, password) => {
    const u = users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
    if (!u) return { ok: false, error: 'No account with that username.' };
    if (!DEMO_LOGIN && !password) return { ok: false, error: 'Enter a password.' };
    setCurrentUser(u);
    return { ok: true };
  };

  const logout = () => setCurrentUser(null);

  const completeForceChange: AuthContextValue['completeForceChange'] = (pw, confirm) => {
    if (!pw || pw.length < 8) return { ok: false, error: 'Use at least 8 characters.' };
    if (pw !== confirm) return { ok: false, error: "Passwords don't match." };
    if (!currentUser) return { ok: false, error: 'Not signed in.' };
    const updated = { ...currentUser, pinHash: 'set', mustChange: false };
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    setCurrentUser(updated);
    return { ok: true };
  };

  return (
    <AuthContext.Provider value={{ currentUser, login, logout, completeForceChange }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export { DEMO_LOGIN };
