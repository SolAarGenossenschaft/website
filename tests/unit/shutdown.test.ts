import { EventEmitter, once } from 'node:events';
import { Agent, createServer, get, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, it, vi } from 'vitest';
import { stopOnSigterm } from '../../server/shutdown.mjs';

const DELAY_MS = 200;

async function start() {
  let finish = () => {};
  const server = createServer((request, response) => {
    if (request.url === '/slow') finish = () => response.end('sent');
    else response.end('ok');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const signals = new EventEmitter();
  const exit = vi.fn();
  stopOnSigterm(server, { delayMs: DELAY_MS, signals, exit });
  // Keeps connections open between requests, as the gateway does.
  const agent = new Agent({ keepAlive: true });
  const load = (path: string) =>
    new Promise<string>((resolve, reject) => {
      get({ host: '127.0.0.1', port, path, agent }, async (response: IncomingMessage) => {
        let body = '';
        for await (const chunk of response) body += chunk;
        resolve(body);
      }).on('error', reject);
    });
  return { server, signals, exit, load, finish: () => finish() };
}

it('still answers new visitors right after the signal, then exits', async () => {
  const { signals, exit, load } = await start();
  signals.emit('SIGTERM');
  expect(await load('/')).toBe('ok');
  expect(exit).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(exit).toHaveBeenCalledExactlyOnceWith(0), 2000);
  await expect(load('/')).rejects.toThrow();
});

it('finishes a request that is still running before it exits', async () => {
  const { server, signals, exit, load, finish } = await start();
  const arrived = once(server, 'request');
  const answer = load('/slow');
  await arrived;
  signals.emit('SIGTERM');
  await new Promise((resolve) => setTimeout(resolve, DELAY_MS * 3));
  expect(exit).not.toHaveBeenCalled();
  finish();
  expect(await answer).toBe('sent');
  await vi.waitFor(() => expect(exit).toHaveBeenCalledExactlyOnceWith(0), 2000);
});
