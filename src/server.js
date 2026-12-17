import { createServer } from 'node:http';
import { criarApp } from './app.js';
import { TOKEN_SECRETARIA } from './config.js';

const porta = Number(process.env.PORT ?? 3000);
createServer(criarApp({ tokenSecretaria: TOKEN_SECRETARIA })).listen(porta, () => {
  console.log(`reserva-salas no ar: http://localhost:${porta}/salas`);
});
