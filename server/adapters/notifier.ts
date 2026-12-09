/**
 * INotificationService and its adapters (Adapter pattern, NFR-031).
 * OutboxNotifier writes each e-mail as an .eml file to var/outbox (development, tests, demo without SMTP).
 * SmtpNotifier sends real e-mail through any SMTP provider.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { config } from "../config";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

export interface INotificationService {
  send(email: Email): Promise<boolean>;
}

export class OutboxNotifier implements INotificationService {
  readonly sent: Email[] = [];
  constructor(private readonly folder = path.join(process.cwd(), "var", "outbox")) {}

  async send(email: Email): Promise<boolean> {
    this.sent.push(email);
    if (config.isTest) return true;
    await mkdir(this.folder, { recursive: true });
    const name = `${new Date().toISOString().replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 8)}.eml`;
    const eml = `From: ${config.smtp.from}\r\nTo: ${email.to}\r\nSubject: ${email.subject}\r\n` +
      `Content-Type: text/plain; charset=utf-8\r\n\r\n${email.text}\r\n`;
    await writeFile(path.join(this.folder, name), eml, "utf8");
    return true;
  }
}

export class SmtpNotifier implements INotificationService {
  private transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.password } : undefined,
  });

  async send(email: Email): Promise<boolean> {
    await this.transport.sendMail({ from: config.smtp.from, to: email.to, subject: email.subject, text: email.text });
    return true;
  }
}

let notifier: INotificationService = config.notifier === "smtp" ? new SmtpNotifier() : new OutboxNotifier();
export const notificationService = (): INotificationService => notifier;
export const setNotificationService = (n: INotificationService): void => {
  notifier = n;
};
