import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, Check, Columns3, Eye, EyeOff, Loader2 } from 'lucide-react';
import './login.css';

export type LoginStatus = 'loading' | 'unconfigured' | 'signed-out' | 'signing-in' | 'signing-out';

type LoginProps = {
  status: LoginStatus;
  error: string;
  onLogin: (username: string, password: string) => Promise<void>;
};

function BoardIllustration() {
  return <div className="db-login-art" aria-hidden="true">
    <div className="db-login-board">
      <div className="db-login-board-top"><Columns3 size={16} /><i /><b /></div>
      <div className="db-login-lanes">
        <div><i /><span /><span /></div>
        <div><i /><span /></div>
        <div><i /><span /><span /></div>
      </div>
    </div>
    <div className="db-login-stamp"><Check size={32} strokeWidth={3.2} /></div>
  </div>;
}

export function LoginScreen({ status, error, onLogin }: LoginProps) {
  const [showPassword, setShowPassword] = useState(false);
  const passwordField = useRef<HTMLInputElement>(null);
  const previousStatus = useRef(status);
  const signingIn = status === 'signing-in';

  useEffect(() => {
    if (previousStatus.current === 'signing-in' && status === 'signed-out') {
      passwordField.current?.focus();
    }
    previousStatus.current = status;
  }, [status]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== 'signed-out' || !passwordField.current) return;
    const values = new FormData(event.currentTarget);
    passwordField.current.value = '';
    setShowPassword(false);
    void onLogin(String(values.get('username')), String(values.get('password')));
  }

  return <main className="db-login">
    <div className="db-login-frame">
      <div className="db-login-cover">
        <div className="db-login-brand">
          <span className="db-login-mark"><Columns3 size={24} strokeWidth={2.2} aria-hidden="true" /></span>
          DotBoard
        </div>
        <BoardIllustration />
      </div>

      <section className="db-login-panel" aria-labelledby="login-title">
        <div className="db-login-content">
          <h1 id="login-title">Inicia sesión</h1>
          <p className="db-login-intro">Entra con tu cuenta para abrir tus tableros.</p>

          {status === 'signed-out' || signingIn ? <form className="db-login-form" method="post" onSubmit={submit} aria-busy={signingIn}>
            <div className="db-login-field">
              <label htmlFor="login-user">Usuario</label>
              <input id="login-user" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
                placeholder="Tu usuario" required maxLength={64} disabled={signingIn} />
            </div>

            <div className="db-login-field">
              <label htmlFor="login-password">Contraseña</label>
              <div className="db-login-password">
                <input ref={passwordField} id="login-password" name="password" type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password" placeholder="Tu contraseña" required maxLength={256} disabled={signingIn} />
                <button type="button" className="db-login-toggle" aria-controls="login-password"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setShowPassword(value => !value)} disabled={signingIn}>
                  {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && <p className="db-login-error" role="alert"><AlertCircle size={18} aria-hidden="true" />{error}</p>}

            <button type="submit" className="db-login-submit" disabled={signingIn}>
              <span aria-live="polite">{signingIn ? 'Iniciando sesión…' : 'Entrar'}</span>
              {signingIn ? <Loader2 className="db-login-spin" size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </form> : <p className="db-login-status" role="status">
            {status === 'unconfigured' ? <AlertCircle size={19} aria-hidden="true" /> : <Loader2 className="db-login-spin" size={19} aria-hidden="true" />}
            {{ loading: 'Comprobando acceso…', unconfigured: 'Acceso sin configurar.', 'signing-out': 'Cerrando sesión…' }[status]}
          </p>}
        </div>
      </section>
    </div>
  </main>;
}
