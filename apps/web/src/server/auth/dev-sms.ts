/**
 * Dev-only SMS inbox: the console provider keeps the last messages in memory so /dev/sms can show them.
 * Never active in production — the console provider itself refuses to start there.
 */
export type DevSms = { id: number; phone: string; text: string; at: number };

const MAX = 50;
const store = globalThis as unknown as { __tilchiDevSms?: { seq: number; items: DevSms[] } };
store.__tilchiDevSms ??= { seq: 0, items: [] }; // globalThis survives dev hot reloads

export function devSmsEnabled() {
  return process.env.NODE_ENV !== "production" && (process.env.SMS_PROVIDER ?? "console") === "console";
}

export function recordDevSms(phone: string, text: string) {
  if (!devSmsEnabled()) return;
  const box = store.__tilchiDevSms!;
  box.items.unshift({ id: ++box.seq, phone, text, at: Date.now() });
  box.items.length = Math.min(box.items.length, MAX);
}

export function listDevSms(): DevSms[] {
  return devSmsEnabled() ? [...store.__tilchiDevSms!.items] : [];
}
