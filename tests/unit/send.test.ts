import { createServer, type AddressInfo, type Server, type Socket } from 'node:net';
import { afterEach, expect, it } from 'vitest';
import { createSender } from '../../src/lib/enquiry/send';

const mail = {
  from: 'website@solaar.ch',
  to: 'kontakt@solaar.ch',
  replyTo: { name: 'Zoë', address: 'zoe@example.org' },
  subject: 'Test',
  text: 'Test',
};

let server: Server;
const sockets = new Set<Socket>();
async function listen(onConnection: (socket: Socket) => void): Promise<number> {
  server = createServer((socket) => {
    sockets.add(socket);
    socket.on('error', () => {});
    onConnection(socket);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
}
afterEach(async () => {
  for (const socket of sockets) socket.destroy();
  sockets.clear();
  await new Promise((resolve) => server.close(resolve));
});

/** A mail server without encryption; returns the commands it received. */
function plainServer(received: string[]) {
  return (socket: Socket) => {
    let inData = false;
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      for (const line of chunk.toString().split('\r\n').filter(Boolean)) {
        if (inData) {
          if (line === '.') { inData = false; socket.write('250 ok\r\n'); }
          continue;
        }
        received.push(line);
        if (line === 'DATA') { inData = true; socket.write('354 go\r\n'); }
        else socket.write('250 ok\r\n');
      }
    });
  };
}

it('gives up when the mail server accepts the connection and then hangs', async () => {
  const port = await listen(() => {});
  const send = createSender({ host: '127.0.0.1', port, requireTLS: false }, 200);
  const start = Date.now();
  await expect(send(mail)).rejects.toMatchObject({ code: 'ETIMEDOUT' });
  expect(Date.now() - start).toBeLessThan(2000);
});

it('delivers the mail', async () => {
  const received: string[] = [];
  const port = await listen(plainServer(received));
  await createSender({ host: '127.0.0.1', port, requireTLS: false }, 5000)(mail);
  expect(received).toContain('RCPT TO:<kontakt@solaar.ch>');
  expect(received).toContain('DATA');
});

it('sends nothing without encryption when encryption is required', async () => {
  const received: string[] = [];
  const port = await listen(plainServer(received));
  await expect(createSender({ host: '127.0.0.1', port, requireTLS: true }, 5000)(mail)).rejects.toThrow();
  expect(received.join('\n')).not.toMatch(/MAIL FROM|DATA/);
});
