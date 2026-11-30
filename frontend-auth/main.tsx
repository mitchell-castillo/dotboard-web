import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { InternalSessionTransport, LOCAL_API_BASE } from './internal-session-transport.mjs';
import { bindTransport } from './lib/api-client';
import './app/globals.css';
import { AccountDialog } from './app/account-dialog';
import type { Workspace } from './lib/board-types';
import { LoginScreen, type LoginStatus } from './login-screen';

const BoardApp = lazy(() => import('./app/board-app'));
const ReaderBoard = lazy(() => import('./app/reader-board'));
type Status = LoginStatus | 'ready' | 'reader';

function App() {
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState('');
  const [client] = useState(() => new InternalSessionTransport());
  const generation = useRef(0);
  const [snapshot, setSnapshot] = useState<Workspace | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const clearSession = () => {
      generation.current++;
      client.invalidate();
      bindTransport(null);
    };
    const expired = () => {
      clearSession();
      setSnapshot(null);
      setError('Tu sesión terminó. Vuelve a iniciar sesión.');
      setStatus('signed-out');
    };
    const leave = () => {
      if (client.authorized) expired();
    };
    window.addEventListener('pagehide', leave);
    window.addEventListener('dotboard-auth-required', expired);

    async function loadConfig() {
      try {
        const response = await fetch('./dotboard-config.json', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw Error();
        const config = await response.json();
        if (config.provider !== 'internal' || config.apiBaseUrl !== LOCAL_API_BASE) throw Error();
        if (!controller.signal.aborted) setStatus('signed-out');
      } catch {
        if (!controller.signal.aborted) setStatus('unconfigured');
      }
    }
    void loadConfig();
    return () => {
      controller.abort();
      clearSession();
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('dotboard-auth-required', expired);
    };
  }, [client]);

  useEffect(() => {
    if (status !== 'reader') return;
    const leave = () => { setSnapshot(null); setStatus('signed-out'); };
    const timer = window.setTimeout(leave, 10 * 60 * 1000);
    window.addEventListener('pagehide', leave);
    return () => { window.clearTimeout(timer); window.removeEventListener('pagehide', leave); };
  }, [status]);

  async function login(username: string, password: string) {
    if (status !== 'signed-out') return;
    const attempt = ++generation.current;
    setStatus('signing-in');
    setError('');
    try {
      const result = await client.login(username, password);
      if (attempt !== generation.current) return;
      if ('workspace' in result && result.actorKind === 'dot') {
        setSnapshot(result.workspace);
        setStatus('reader');
        return;
      }
      bindTransport(client);
      setStatus('ready');
    } catch {
      if (attempt !== generation.current) return;
      setError('No se pudo iniciar sesión. Revisa tu usuario y contraseña e inténtalo de nuevo.');
      setStatus('signed-out');
    }
  }

  async function logout() {
    bindTransport(null);
    setError('');
    setStatus('signing-out');
    try {
      await client.logout();
    } catch {
      setError('Cerraste la sesión en este navegador. El servidor no confirmó la salida.');
    } finally {
      setStatus('signed-out');
    }
  }

  if (status === 'reader' && snapshot) return <Suspense fallback={<p>Cargando tableros…</p>}>
    <ReaderBoard workspace={snapshot} onClose={() => { setSnapshot(null); setStatus('signed-out'); }} />
  </Suspense>;
  if (status === 'reader') return null;
  if (status === 'ready') return <Suspense fallback={<p>Cargando tablero privado…</p>}>
    <BoardApp accountMenu={client.actorKind === 'dot'
      ? <button className="button secondary" onClick={() => void logout()}>Cerrar sesión de dot</button>
      : <AccountDialog client={client} onLogout={logout} />} />
  </Suspense>;

  return <LoginScreen status={status} error={error} onLogin={login} />;
}

createRoot(document.getElementById('root')!).render(<App />);
