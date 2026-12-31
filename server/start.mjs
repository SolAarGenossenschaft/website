// Starts the built website, in the container and with `pnpm start`.
import { stopOnSigterm } from './shutdown.mjs';

// Otherwise the import starts a server that we cannot get hold of.
process.env.ASTRO_NODE_AUTOSTART = 'disabled';
const { startServer } = await import('../dist/server/entry.mjs');

const { server, done } = startServer();
done.catch((error) => {
  console.error(error);
  process.exit(1);
});
stopOnSigterm(server.server);
