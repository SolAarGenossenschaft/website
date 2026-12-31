/**
 * Stops the server on SIGTERM, which Kubernetes sends before it replaces a pod.
 * Node as process 1 of a container ignores the signal unless it is handled.
 *
 * For `delayMs` everything goes on as before: the gateway still sends visitors
 * here until it knows that the pod is going. Then no new connections, requests
 * under way are finished, and the process ends. An enquiry takes 15 s at most
 * (src/lib/enquiry/send.ts); with the delay that must stay below the 30 s after
 * which Kubernetes kills the process.
 *
 * @param {import('node:http').Server} server
 * @param {{ delayMs?: number, signals?: import('node:events').EventEmitter, exit?: (code: number) => void }} [options]
 */
export function stopOnSigterm(server, { delayMs = 5000, signals = process, exit = process.exit } = {}) {
  signals.once('SIGTERM', () => {
    setTimeout(() => {
      // close() ends idle connections only once; one that becomes idle later
      // would hold up the end.
      const idle = setInterval(() => server.closeIdleConnections(), 100);
      server.close(() => {
        clearInterval(idle);
        exit(0);
      });
    }, delayMs);
  });
}
