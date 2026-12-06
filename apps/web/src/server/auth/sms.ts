/** SMS delivery abstraction. Pick the implementation with SMS_PROVIDER=console|eskiz. */
import { recordDevSms } from "./dev-sms";

export interface SmsProvider {
  send(phone: string, text: string): Promise<void>;
}

/** Dev only: prints the message (including the OTP) to the server log and the /dev/sms inbox. */
class ConsoleSmsProvider implements SmsProvider {
  async send(phone: string, text: string) {
    console.log(`[sms:console] -> ${phone}: ${text}`);
    recordDevSms(phone, text);
  }
}

/** Eskiz.uz (https://documenter.getpostman.com/view/663428/RzfmES4z). */
class EskizSmsProvider implements SmsProvider {
  private token: string | null = null;
  private tokenAt = 0;

  private async login(): Promise<string> {
    // Eskiz tokens live ~30 days; refresh daily to stay safe.
    if (this.token && Date.now() - this.tokenAt < 864e5) return this.token;
    const body = new URLSearchParams({
      email: process.env.ESKIZ_EMAIL ?? "",
      password: process.env.ESKIZ_PASSWORD ?? "",
    });
    const res = await fetch("https://notify.eskiz.uz/api/auth/login", { method: "POST", body });
    if (!res.ok) throw new Error(`Eskiz login failed: ${res.status}`);
    const json = (await res.json()) as { data?: { token?: string } };
    if (!json.data?.token) throw new Error("Eskiz login: no token");
    this.token = json.data.token;
    this.tokenAt = Date.now();
    return this.token;
  }

  async send(phone: string, text: string) {
    const token = await this.login();
    const body = new URLSearchParams({
      mobile_phone: phone.replace(/^\+/, ""),
      message: text,
      from: process.env.ESKIZ_FROM ?? "4546",
    });
    const res = await fetch("https://notify.eskiz.uz/api/message/sms/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body,
    });
    if (!res.ok) throw new Error(`Eskiz send failed: ${res.status}`);
  }
}

let provider: SmsProvider | undefined;

export function getSmsProvider(): SmsProvider {
  if (provider) return provider;
  const kind = process.env.SMS_PROVIDER ?? "console";
  if (kind === "eskiz") provider = new EskizSmsProvider();
  else if (process.env.NODE_ENV === "production")
    throw new Error("SMS_PROVIDER=console is not allowed in production");
  else provider = new ConsoleSmsProvider();
  return provider;
}
