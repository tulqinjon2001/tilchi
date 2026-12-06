import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { phoneNumber } from "better-auth/plugins";
import { prisma } from "@tilchi/db";
import { getSmsProvider } from "./sms";

/** Uzbek mobile numbers in E.164: +998 followed by 9 digits. */
export const UZ_PHONE = /^\+998\d{9}$/;

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
    : undefined;

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  socialProviders: google,
  user: {
    additionalFields: {
      // input:false -> clients can never set these
      role: { type: "string", defaultValue: "USER", input: false },
      uiLocale: { type: "string", defaultValue: "uz-Latn", input: false },
    },
  },
  plugins: [
    phoneNumber({
      expiresIn: 300,
      allowedAttempts: 3,
      phoneNumberValidator: (p) => UZ_PHONE.test(p),
      sendOTP: ({ phoneNumber: phone, code }) => {
        // Not awaited on purpose: response time must not reveal whether SMS delivery worked.
        void getSmsProvider()
          .send(phone, `Tilchi tasdiqlash kodi: ${code}`)
          .catch((e) => console.error("[sms] send failed", e));
      },
      // Phone-only accounts still need a unique email in Better Auth's core schema.
      signUpOnVerification: {
        getTempEmail: (p) => `${p.replace("+", "")}@phone.tilchi.invalid`,
        getTempName: () => "Foydalanuvchi",
      },
      schema: { user: { fields: { phoneNumber: "phone" } } },
    }),
    nextCookies(), // keep last
  ],
});

export const googleEnabled = !!google;
