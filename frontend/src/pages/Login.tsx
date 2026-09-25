import { useState, type FC } from 'react';
import { useAuth, DEMO_LOGIN } from '../context/AuthContext';
import { mockUsers } from '../data/mockData';

// Matches renderLogin() — a plain username + password form. The HTML's own
// comment explains why: the old account picker listed every person in the
// office on an unauthenticated screen, handing anyone who opened the file
// the staff roster and half of each credential before they typed.
export const Login: FC = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState(DEMO_LOGIN ? 'admin' : '');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  const submit = () => {
    const r = login(username, password);
    if (!r.ok) setErr(r.error);
  };

  return (
    <div style={{ maxWidth: 360, margin: '70px auto' }} className="panel">
      <div style={{ padding: '22px 22px 4px' }}>
        <h1 style={{ fontSize: 19 }}>Finotero</h1>
        <div className="subT">Sign in to your book</div>
      </div>
      <div style={{ padding: '10px 22px 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label style={{ fontSize: 12, color: 'var(--mut)' }}>
          Username
          <input
            autoComplete="username" autoCapitalize="none" spellCheck={false}
            value={username} onChange={(e) => setUsername(e.target.value)}
            style={{ width: '100%', marginTop: 4 }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </label>
        <label style={{ fontSize: 12, color: 'var(--mut)' }}>
          Password
          <input
            type="password" autoComplete="current-password"
            value={password} onChange={(e) => setPassword(e.target.value)}
            style={{ width: '100%', marginTop: 4 }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </label>
        {DEMO_LOGIN && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {mockUsers.map((u) => (
              <button key={u.id} className="btn gh" style={{ fontSize: 11 }} onClick={() => setUsername(u.username)}>
                {u.role === 'admin' ? 'Owner' : u.name}
              </button>
            ))}
          </div>
        )}
        {err && <div style={{ color: 'var(--red)', fontSize: 12 }}>{err}</div>}
        <button className="btn pri" style={{ justifyContent: 'center', marginTop: 2 }} onClick={submit}>Sign in</button>
        <div style={{ fontSize: 11, color: 'var(--dim)', lineHeight: 1.6 }}>
          {DEMO_LOGIN
            ? 'Demo sign-in is on — any password works for a seeded account. Turn this off and set real passwords before real use.'
            : 'Forgotten your password? Your admin can set a new one for you.'}
        </div>
      </div>
    </div>
  );
};

export default Login;
