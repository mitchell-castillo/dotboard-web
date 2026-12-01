import { useState } from 'react';
import { Columns3, Eye, LogOut } from 'lucide-react';
import type { Workspace } from '../lib/board-types';
import { descriptionPlainText } from '../lib/description-format';
import BoardCanvas from './board-canvas';
import './workspace.css';

export default function ReaderBoard({ workspace, onClose }: { workspace: Workspace; onClose: () => void }) {
  const [selected, setSelected] = useState(workspace.boards[0]?.id ?? '');
  const board = workspace.boards.find(item => item.id === selected);
  return <main className="reader-board studio-workspace">
    <header className="reader-top"><div className="studio-brand"><span><Columns3 size={22}/></span>DotBoard</div>
      <span><Eye size={16}/>Solo lectura</span><button className="button secondary" onClick={onClose}><LogOut size={16}/>Salir</button></header>
    <div className="reader-inner">
      <label className="reader-select">Tablero<select value={selected} onChange={e=>setSelected(e.target.value)}>
        {workspace.boards.map(item=><option key={item.id} value={item.id}>{item.name}{item.paused?' · Pausado':''}</option>)}
      </select></label>
      {board ? <><div className="board-heading"><div className="board-summary"><h1>{board.name}</h1>
        {board.description&&<p>{board.description}</p>}</div></div>
        <BoardCanvas key={board.id}>{board.columns.map(column=><section key={column.id} className="column" aria-label={column.name}>
          <div className="column-heading"><h2>{column.name}</h2><span className="column-count">{column.cards.length}</span></div>
          <div className="cards">{column.cards.map(card=><details className="task-card" key={card.id}>
            <summary>{card.title}</summary>
            {card.description&&<p className="reader-detail">{descriptionPlainText(card.description)}</p>}
            {card.comments?.map(comment=><p key={comment.id} className="reader-detail">{comment.body}</p>)}
            {!card.description&&!card.comments?.length&&<p className="reader-detail">Sin detalles adicionales.</p>}
          </details>)}</div>{!column.cards.length&&<div className="empty-column"><p>Sin tarjetas</p></div>}
        </section>)}</BoardCanvas></> : <p>Todavía no hay tableros.</p>}
    </div>
  </main>;
}
