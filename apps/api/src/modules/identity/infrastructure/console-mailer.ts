/* eslint-disable no-console */
import type { Mailer } from '../application/ports.js';

export class ConsoleMailer implements Mailer {
  async send(to: string, subject: string, html: string): Promise<void> {
    const urlMatch = html.match(/href="([^"]+)"/);
    const link = urlMatch?.[1] ?? '(no link)';
    console.log(`\n📧  [DEV MAILER] → ${to}\n    Asunto: ${subject}\n    Enlace: ${link}\n`);
  }
}
