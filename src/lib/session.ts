import { redirect } from "next/navigation";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { auth0 } from "@/lib/auth0";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required.");
}
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

export type AppRole = "ADMIN" | "TECHNICIAN";

export type AppUser = {
  id: string;
  auth0Id: string;
  name: string | null;
  email: string;
  emailVerified: boolean;
  role: AppRole;
  companyId: string | null;
};

type SessionUser = {
  sub?: string;
  email?: string;
  name?: string;
  email_verified?: boolean;
};

async function getOrCreateDefaultCompanyId(): Promise<string> {
  const existing = await prisma.company.findFirst({ select: { id: true } });
  if (existing) {
    return existing.id;
  }

  const company = await prisma.company.create({
    data: { name: "RepairTrail Demo HVAC" },
    select: { id: true },
  });

  return company.id;
}

function toSessionUser(user: unknown): SessionUser {
  if (!user || typeof user !== "object") {
    return {};
  }

  const typedUser = user as Record<string, unknown>;
  return {
    sub: typeof typedUser.sub === "string" ? typedUser.sub : undefined,
    email: typeof typedUser.email === "string" ? typedUser.email : undefined,
    name: typeof typedUser.name === "string" ? typedUser.name : undefined,
    email_verified:
      typeof typedUser.email_verified === "boolean"
        ? typedUser.email_verified
        : undefined,
  };
}

export async function getCurrentAppUser(): Promise<AppUser | null> {
  const session = await auth0.getSession();
  if (!session?.user) {
    return null;
  }

  const identity = toSessionUser(session.user);
  if (!identity.sub || !identity.email) {
    return null;
  }

  const defaultCompanyId = await getOrCreateDefaultCompanyId();

  const user = await prisma.user.upsert({
    where: { auth0Id: identity.sub },
    update: {
      email: identity.email,
      name: identity.name,
      emailVerified: Boolean(identity.email_verified),
      companyId: defaultCompanyId,
    },
    create: {
      auth0Id: identity.sub,
      email: identity.email,
      name: identity.name,
      emailVerified: Boolean(identity.email_verified),
      role: "TECHNICIAN",
      companyId: defaultCompanyId,
    },
  });

  return {
    ...user,
    role: (user.role ?? "TECHNICIAN") as AppRole,
    companyId: user.companyId ?? null,
  };
}

export async function requireAppUser(): Promise<AppUser> {
  const user = await getCurrentAppUser();
  if (!user) {
    redirect("/auth/login");
  }
  return user;
}

export async function requireAdminUser(): Promise<AppUser> {
  const user = await requireAppUser();
  if (user.role !== "ADMIN") {
    redirect("/");
  }
  return user;
}
