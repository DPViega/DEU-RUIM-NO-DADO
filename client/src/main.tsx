import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './theme.css';
import { Host } from './routes/Host';
import { Play } from './routes/Play';
import { Gm } from './routes/Gm';

const path = location.pathname;
const Page = path.startsWith('/host') ? Host : path.startsWith('/gm') ? Gm : path.startsWith('/play') ? Play : Home;

function Home() {
  return (
    <main className="min-h-full grid place-items-center p-6 text-center">
      <div className="space-y-6">
        <h1 className="display text-5xl text-orange">Deu ruim no dado!</h1>
        <p>Você escreve. O grupo vota. O dado estraga tudo.</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a className="rounded-lg bg-orange text-navy px-6 py-3 font-bold" href="/host">Abrir na TV</a>
          <a className="rounded-lg border-2 border-teal px-6 py-3 font-bold" href="/play">Entrar no celular</a>
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
