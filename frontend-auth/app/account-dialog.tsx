import { useRef, useState } from 'react';
import { Check, Copy, KeyRound, LogOut, UserRound, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { InternalSessionTransport } from '../internal-session-transport.mjs';

type Props = { client: InternalSessionTransport; onLogout: () => Promise<void> };

type DotAccount = {version: number; access: 'workspace' | 'read-only'};
type Status = 'loading' | 'ready' | 'load-error' | 'saving' | 'created' | 'retry';

export function AccountDialog({ client, onLogout }: Props) {
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<DotAccount | null>(null);
  const [password, setPassword] = useState('');
  const [state, setState] = useState<Status>('loading');
  const [count, setCount] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [notice, setNotice] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const generation = useRef(0);

  function requireSession(response: Response) {
    if (response.status === 401) window.dispatchEvent(new Event('dotboard-auth-required'));
    if (!response.ok) throw Error();
  }

  async function loadAccount() {
    const attempt = ++generation.current;
    setNotice('');
    setState('loading');
    try {
      const response = await client.getDotAccount({signal:AbortSignal.timeout(30000)});
      if (attempt !== generation.current) return;
      requireSession(response);
      const data = await response.json();
      if (attempt !== generation.current) return;
      const info = data.dotAccount;
      if (data.actorKind !== 'user' || (info !== null && (!Number.isSafeInteger(info?.version)
        || info.version < 1 || !['read-only','workspace'].includes(info.access)))) throw Error();
      setAccount(info);
      setState('ready');
    } catch {
      if (attempt === generation.current) setState('load-error');
    }
  }

  async function saveAccess() {
    if (busy.current) return;
    busy.current = true;
    const secret = password || Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2,'0')).join('');
    setPassword(secret);
    setNotice('');
    setState('saving');
    try {
      const options = {signal:AbortSignal.timeout(30000)};
      const response = account
        ? await client.grantDotWorkspace(secret, account.version, options)
        : await client.createDotReader(secret, options);
      if (response.status === 409) {
        setPassword('');
        await loadAccount();
        setNotice('El acceso cambió en otra sesión. Revisa su estado antes de continuar.');
        return;
      }
      requireSession(response);
      const probe = new InternalSessionTransport();
      try {
        const login = await probe.login('dot',secret,{signal:AbortSignal.timeout(45000)});
        if (login.actorKind !== 'dot') throw Error();
        if (account) {
          if (!probe.authorized) throw Error();
          const read = await probe.request('/workspace',{signal:AbortSignal.timeout(45000)});
          if (!read.ok) throw Error();
          const data = await read.json();
          if (!Array.isArray(data.workspace?.boards)) throw Error();
          setCount(data.workspace.boards.length);
        } else {
          if (!('workspace' in login) || !Array.isArray(login.workspace?.boards)) throw Error();
          setCount(login.workspace.boards.length);
        }
      } catch {
        setNotice('La contraseña está guardada. Queda pendiente comprobar el acceso.');
      } finally {
        if (probe.authorized) await probe.logout({signal:AbortSignal.timeout(10000)}).catch(() => {});
      }
      setState('created');
    } catch {
      setState('retry');
      setNotice('El servidor no confirmó el cambio. Puedes reintentar con la misma contraseña.');
    } finally {
      busy.current = false;
    }
  }

  async function copyPassword() {
    try { await navigator.clipboard.writeText(password); setNotice('Contraseña copiada.'); }
    catch { setRevealed(true); setNotice('Selecciona y copia la contraseña.'); requestAnimationFrame(() => input.current?.select()); }
  }

  return <Dialog open={open} onOpenChange={next => {
    if (busy.current) return;
    setOpen(next);
    setRevealed(false);
    setPassword('');
    setCount(null);
    setNotice('');
    if (next) void loadAccount();
    else generation.current++;
  }}>
    <DialogTrigger asChild><button type="button" className="icon-button studio-account" aria-label="Cuenta" title="Cuenta"><UserRound size={18}/></button></DialogTrigger>
    <DialogContent className="modal studio-account-dialog" showCloseButton={false}>
      <div className="studio-dialog-head"><DialogTitle className="modal-title">Tu cuenta</DialogTitle>
        <DialogClose asChild><button className="icon-button" aria-label="Cerrar" disabled={state==='saving'}><X size={18}/></button></DialogClose></div>
      <DialogDescription className="modal-desc">Administra el acceso de tu dot a los tableros.</DialogDescription>
      <section className="studio-credential"><h3><KeyRound size={18}/> Acceso de dot</h3>
        {state==='created' ? <>
          <p role="status"><Check size={16}/> {count===null?'Credencial guardada':`${account?'Acceso completo comprobado':'Lectura comprobada'} · ${count} ${count===1?'tablero':'tableros'}`}</p>
          <label>Usuario<input value="dot" readOnly /></label>
          <label>Contraseña<input ref={input} value={password} type={revealed?'text':'password'} autoComplete="off" readOnly /></label>
          <div className="studio-credential-actions"><button type="button" className="button secondary" onClick={()=>setRevealed(v=>!v)}>{revealed?'Ocultar':'Mostrar'}</button>
          <button type="button" className="button primary" onClick={()=>void copyPassword()}><Copy size={15}/>Copiar contraseña</button></div>
          <small>Guárdala en las credenciales de tu dot antes de cerrar esta ventana.</small>
        </> : state==='loading' ? <p role="status">Consultando acceso…</p>
          : state==='load-error' ? <><p>No se pudo consultar el acceso de dot.</p>
            <button type="button" className="button secondary" onClick={()=>void loadAccount()}>Volver a consultar</button></> : <>
          <p>{account
            ? account.access==='workspace' ? 'Dot puede administrar tus tableros, columnas y tarjetas.'
              : 'Dot tiene acceso de lectura. Puedes darle permiso para crear, editar y administrar tus tableros.'
            : 'La cuenta dot podrá leer las columnas y tarjetas de tus tableros actuales.'}</p>
          {account&&<small>Al generar la nueva contraseña se invalidarán la anterior y las sesiones abiertas de dot.</small>}
          <button type="button" className="button primary" disabled={state==='saving'} onClick={()=>void saveAccess()}>
            {state==='saving'?'Guardando…':state==='retry'?'Reintentar':!account?'Crear acceso de dot'
              :account.access==='workspace'?'Generar nueva contraseña':'Activar acceso completo y generar contraseña'}
          </button>
        </>}
        {notice&&<p role="status">{notice}</p>}
      </section>
      <button type="button" className="button secondary studio-logout" disabled={state==='saving'} onClick={()=>void onLogout()}><LogOut size={16}/>Cerrar sesión</button>
    </DialogContent>
  </Dialog>;
}
