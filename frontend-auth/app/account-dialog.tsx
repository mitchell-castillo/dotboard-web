import { useRef, useState } from 'react';
import { Check, Copy, KeyRound, LogOut, UserRound, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { InternalSessionTransport, LOCAL_API_BASE } from '../internal-session-transport.mjs';

type Props = { client: InternalSessionTransport; onLogout: () => Promise<void> };

export function AccountDialog({ client, onLogout }: Props) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'created' | 'exists' | 'retry'>('idle');
  const [count, setCount] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [notice, setNotice] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const busy = useRef(false);

  async function createReader() {
    if (busy.current) return;
    busy.current = true;
    const secret = password || Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2,'0')).join('');
    setPassword(secret);
    setNotice('');
    setState('saving');
    try {
      const response = await client.createDotReader(secret, {signal:AbortSignal.timeout(30000)});
      if (response.status === 401) { window.dispatchEvent(new Event('dotboard-auth-required')); return; }
      if (response.status === 409) { setPassword(''); setState('exists'); return; }
      if (!response.ok) throw Error();
      setState('created');
      try {
        const verified = await fetch(LOCAL_API_BASE + '/auth/login', {method:'POST', credentials:'omit', redirect:'error',
          cache:'no-store', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(45000), headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username:'dot',password:secret})});
        if (!verified.ok) throw Error();
        const data = await verified.json();
        if (data.actorKind !== 'dot' || data.access !== 'read-only' || !Array.isArray(data.workspace?.boards)) throw Error();
        setCount(data.workspace.boards.length);
      } catch { setNotice('La cuenta está creada. Queda pendiente comprobar la lectura.'); }
    } catch { setState('retry'); setNotice('No se confirmó la creación. Puedes reintentar con la misma contraseña.'); }
    finally { busy.current=false; }
  }

  async function copyPassword() {
    try { await navigator.clipboard.writeText(password); setNotice('Contraseña copiada.'); }
    catch { setRevealed(true); setNotice('Selecciona y copia la contraseña.'); requestAnimationFrame(() => input.current?.select()); }
  }

  return <Dialog open={open} onOpenChange={next => {
    if (busy.current) return;
    setOpen(next);
    if (!next) { setRevealed(false); setNotice(''); if (state === 'created') { setPassword(''); setState('exists'); } }
  }}>
    <DialogTrigger asChild><button type="button" className="icon-button studio-account" aria-label="Cuenta" title="Cuenta"><UserRound size={18}/></button></DialogTrigger>
    <DialogContent className="modal studio-account-dialog" showCloseButton={false}>
      <div className="studio-dialog-head"><DialogTitle className="modal-title">Tu cuenta</DialogTitle>
        <DialogClose asChild><button className="icon-button" aria-label="Cerrar" disabled={state==='saving'}><X size={18}/></button></DialogClose></div>
      <DialogDescription className="modal-desc">Administra el acceso de tu dot a los tableros.</DialogDescription>
      <section className="studio-credential"><h3><KeyRound size={18}/> Acceso de dot</h3>
        {state==='created' ? <>
          <p role="status"><Check size={16}/> {count===null?'Cuenta creada':`Lectura comprobada · ${count} ${count===1?'tablero':'tableros'}`}</p>
          <label>Usuario<input value="dot" readOnly /></label>
          <label>Contraseña<input ref={input} value={password} type={revealed?'text':'password'} autoComplete="off" readOnly /></label>
          <div className="studio-credential-actions"><button type="button" className="button secondary" onClick={()=>setRevealed(v=>!v)}>{revealed?'Ocultar':'Mostrar'}</button>
          <button type="button" className="button primary" onClick={()=>void copyPassword()}><Copy size={15}/>Copiar contraseña</button></div>
          <small>Guárdala en las credenciales de tu dot antes de cerrar esta ventana.</small>
        </> : state==='exists' ? <p>La cuenta de dot ya existe. Usa la contraseña guardada para consultar los tableros.</p> : <>
          <p>La cuenta <strong>dot</strong> podrá leer las columnas y tarjetas de tus tableros actuales.</p>
          <button type="button" className="button primary" disabled={state==='saving'} onClick={()=>void createReader()}>{state==='saving'?'Creando…':state==='retry'?'Reintentar':'Crear acceso de dot'}</button>
        </>}
        {notice&&<p role="status">{notice}</p>}
      </section>
      <button type="button" className="button secondary studio-logout" disabled={state==='saving'} onClick={()=>void onLogout()}><LogOut size={16}/>Cerrar sesión</button>
    </DialogContent>
  </Dialog>;
}
