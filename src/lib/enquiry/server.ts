// Connects the enquiry with the settings of the running server.
import {
  MAIL_FROM,
  MAIL_TO,
  SMTP_HOST,
  SMTP_PASSWORD,
  SMTP_PORT,
  SMTP_REQUIRE_TLS,
  SMTP_USER,
} from 'astro:env/server';
import { handleEnquiry, readForm, type Deps, type Result } from './handle';
import { createSender } from './send';
import { OnceOnly, RateLimiter } from './spam';

// Below the adapter's own limit in astro.config.mjs, which ends in a 500.
export const MAX_BODY_BYTES = 65_536;

const WINDOW_MS = 10 * 60_000;

const deps: Deps = {
  send: createSender({
    host: SMTP_HOST,
    port: SMTP_PORT,
    requireTLS: SMTP_REQUIRE_TLS,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD ?? '' } : undefined,
  }),
  limiter: new RateLimiter(5, WINDOW_MS),
  once: new OnceOnly<Result>(WINDOW_MS, (result) => result.status === 'sent'),
  now: Date.now,
  log: console.error,
  cfg: { from: MAIL_FROM, to: MAIL_TO },
};

// The privacy page says that visitors' addresses are forgotten after about ten
// minutes, so this must not wait for the next enquiry.
setInterval(() => {
  deps.limiter.prune(Date.now());
  deps.once.prune(Date.now());
}, 60_000).unref();

/** The visitor's address: the gateway sets this header itself, X-Forwarded-For can be faked. */
const clientOf = (request: Request, clientAddress: string) =>
  request.headers.get('x-envoy-external-address') ?? clientAddress;

export async function processForm(data: FormData, request: Request, clientAddress: string): Promise<Result> {
  return handleEnquiry(data, clientOf(request, clientAddress), deps);
}

export async function processRequest(request: Request, clientAddress: string): Promise<Result> {
  const data = await readForm(request, MAX_BODY_BYTES);
  return data instanceof FormData ? processForm(data, request, clientAddress) : data;
}
