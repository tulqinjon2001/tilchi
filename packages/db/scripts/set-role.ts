/**
 * Bootstrap the first admin (there is no UI for this on purpose):
 *   pnpm --filter @tilchi/db set-role +998901234567 ADMIN
 *   pnpm --filter @tilchi/db set-role someone@example.com EDITOR
 */
import { PrismaClient, type Role } from "@prisma/client";

const [id, role] = process.argv.slice(2);
const ROLES: Role[] = ["USER", "EDITOR", "ADMIN"];
if (!id || !ROLES.includes(role as Role)) {
  console.error("usage: set-role <phone|email> <USER|EDITOR|ADMIN>");
  process.exit(1);
}

const prisma = new PrismaClient();
const user = await prisma.user.findFirst({ where: { OR: [{ phone: id }, { email: id }] } });
if (!user) {
  console.error(`No user with phone/email "${id}". Sign in once first so the account exists.`);
  process.exit(1);
}
await prisma.user.update({ where: { id: user.id }, data: { role: role as Role } });
console.log(`${user.phone ?? user.email}: ${user.role} -> ${role}`);
await prisma.$disconnect();
