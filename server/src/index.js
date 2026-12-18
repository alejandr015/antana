import { createServerContainer } from './infrastructure/container.js';
import { createApp } from './infrastructure/http/createApp.js';

const PORT = Number(process.env.PORT || 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

const container = createServerContainer();
const app = createApp({
  useCases: container.useCases,
  providerName: container.providerName,
  corsOrigins: CORS_ORIGIN
});

app.listen(PORT, () => {
  process.stdout.write(
    `[Antana Server] Escuchando en puerto ${PORT} (provider=${container.providerName})\n`
  );
});
