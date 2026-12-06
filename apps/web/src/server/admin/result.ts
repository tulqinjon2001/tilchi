import { z } from "zod";

export type Result<T = void> = { ok: true; data: T } | { ok: false; error: string };
export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = (error: string): Result<never> => ({ ok: false, error });

/** Validate untrusted input; the error names the first bad field. */
export function parseInput<S extends z.ZodTypeAny>(schema: S, input: unknown): Result<z.infer<S>> {
  const r = schema.safeParse(input);
  if (r.success) return ok(r.data);
  const i = r.error.issues[0]!;
  const field = i.path.join(".");
  return fail(field ? `${field}: ${i.message}` : i.message);
}

/**
 * Duck-typed on purpose: under Next's bundler the Prisma error class can be loaded twice, which
 * makes `instanceof` false for a genuine Prisma error (it worked in tests and failed in the browser).
 */
function prismaCode(e: unknown): string | null {
  if (!e || typeof e !== "object") return null;
  const { name, code } = e as { name?: unknown; code?: unknown };
  return name === "PrismaClientKnownRequestError" && typeof code === "string" ? code : null;
}

/** Run a DB write and turn the common Prisma failures into readable messages. */
export async function guarded<T>(fn: () => Promise<Result<T>>, messages: { unique?: string; fk?: string } = {}): Promise<Result<T>> {
  try {
    return await fn();
  } catch (e) {
    const code = prismaCode(e);
    if (code) {
      if (code === "P2002") return fail(messages.unique ?? "Bunday yozuv allaqachon mavjud");
      if (code === "P2003") return fail(messages.fk ?? "Bog‘liq yozuv topilmadi yoki o‘chirib bo‘lmaydi");
      if (code === "P2025") return fail("Yozuv topilmadi");
    }
    throw e;
  }
}

/**
 * For UPDATEs: a blank optional form field means "clear it". Prisma treats undefined as "leave
 * unchanged", so cleared fields must be written as null or the old value silently survives.
 */
export function withNulls<T extends Record<string, unknown>>(data: T, optionalKeys: readonly string[]): T {
  const out: Record<string, unknown> = { ...data };
  for (const k of optionalKeys) if (out[k] === undefined) out[k] = null;
  return out as T;
}
