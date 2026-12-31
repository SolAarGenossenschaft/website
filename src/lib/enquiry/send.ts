import nodemailer from 'nodemailer';
import type { Mail } from './mail';

export type SmtpOptions = {
  host: string;
  port: number;
  requireTLS: boolean;
  auth?: { user: string; pass: string };
};

const STEP_TIMEOUT_MS = 10_000;

/** Resolves once the mail server has accepted the mail, rejects after `timeoutMs` at the latest. */
export function createSender(smtp: SmtpOptions, timeoutMs = 15_000) {
  const transport = nodemailer.createTransport({
    ...smtp,
    secure: false, // port 587: the connection is encrypted with STARTTLS
    connectionTimeout: STEP_TIMEOUT_MS,
    greetingTimeout: STEP_TIMEOUT_MS,
    socketTimeout: STEP_TIMEOUT_MS,
  });

  return async (mail: Mail): Promise<void> => {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(Object.assign(new Error('mail server too slow'), { code: 'ETIMEDOUT' })),
        timeoutMs,
      );
    });
    try {
      await Promise.race([transport.sendMail(mail), timeout]);
    } finally {
      clearTimeout(timer);
    }
  };
}
