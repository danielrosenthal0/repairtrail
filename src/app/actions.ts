"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { requireAdminUser, requireAppUser, type AppRole } from "@/lib/session";

type JobStatus = "OPEN" | "IN_PROGRESS" | "COMPLETED";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required.");
}
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function getString(formData: FormData, key: string): string {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw.trim() : "";
}

function getDate(formData: FormData, key: string): Date | null {
  const raw = getString(formData, key);
  if (!raw) {
    return null;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

function getInt(formData: FormData, key: string, fallback = 1): number {
  const raw = Number(getString(formData, key));
  if (!Number.isFinite(raw) || raw <= 0) {
    return fallback;
  }

  return Math.floor(raw);
}

function getFloat(formData: FormData, key: string): number | null {
  const raw = Number(getString(formData, key));
  return Number.isFinite(raw) ? raw : null;
}

async function getAuthorizedJob(jobId: string, userId: string, role: AppRole) {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      property: {
        select: {
          id: true,
          companyId: true,
        },
      },
    },
  });

  if (!job) {
    throw new Error("Job not found.");
  }

  const canAccess = role === "ADMIN" || job.technicianId === userId;
  if (!canAccess) {
    throw new Error("You do not have permission for this job.");
  }

  return job;
}

export async function setRoleAction(formData: FormData) {
  const user = await requireAppUser();
  const role = getString(formData, "role");

  if (role !== "ADMIN" && role !== "TECHNICIAN") {
    throw new Error("Invalid role.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { role },
  });

  revalidatePath("/");
  redirect("/");
}

export async function createJobAction(formData: FormData) {
  const user = await requireAdminUser();
  if (!user.companyId) {
    throw new Error("You must belong to a company to create jobs.");
  }

  const title = getString(formData, "title");
  if (!title) {
    throw new Error("Job title is required.");
  }

  const description = getString(formData, "description") || null;
  const scheduledFor = getDate(formData, "scheduledFor");

  let propertyId = getString(formData, "propertyId");
  if (!propertyId) {
    const addressLine1 = getString(formData, "addressLine1");
    const city = getString(formData, "city");
    const state = getString(formData, "state");
    const postalCode = getString(formData, "postalCode");

    if (!addressLine1 || !city || !state || !postalCode) {
      throw new Error("Provide property selection or complete new property fields.");
    }

    const property = await prisma.property.create({
      data: {
        companyId: user.companyId,
        addressLine1,
        addressLine2: getString(formData, "addressLine2") || null,
        city,
        state,
        postalCode,
        notes: getString(formData, "propertyNotes") || null,
        createdById: user.id,
      },
      select: { id: true },
    });

    propertyId = property.id;
  } else {
    const existingProperty = await prisma.property.findFirst({
      where: {
        id: propertyId,
        companyId: user.companyId,
      },
      select: { id: true },
    });

    if (!existingProperty) {
      throw new Error("Selected property does not exist.");
    }
  }

  const technicianId = getString(formData, "technicianId") || null;
  if (technicianId) {
    const technician = await prisma.user.findFirst({
      where: {
        id: technicianId,
        companyId: user.companyId,
        role: "TECHNICIAN",
      },
      select: { id: true },
    });

    if (!technician) {
      throw new Error("Selected technician is not valid.");
    }
  }

  const job = await prisma.job.create({
    data: {
      companyId: user.companyId,
      propertyId,
      title,
      description,
      scheduledFor,
      technicianId,
      createdById: user.id,
    },
    select: { id: true },
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath(`/properties/${propertyId}`);
  redirect(`/jobs/${job.id}`);
}

export async function addJobNoteAction(formData: FormData) {
  const user = await requireAppUser();
  const jobId = getString(formData, "jobId");
  const content = getString(formData, "content");

  if (!jobId || !content) {
    throw new Error("Job and note are required.");
  }

  await getAuthorizedJob(jobId, user.id, user.role);

  await prisma.jobNote.create({
    data: {
      jobId,
      content,
      createdById: user.id,
    },
  });

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/admin");
}

export async function addJobPhotoAction(formData: FormData) {
  const user = await requireAppUser();
  const jobId = getString(formData, "jobId");
  const imageUrl = getString(formData, "imageUrl");
  const caption = getString(formData, "caption") || null;

  if (!jobId || !imageUrl) {
    throw new Error("Job and photo URL are required.");
  }

  await getAuthorizedJob(jobId, user.id, user.role);

  await prisma.jobPhoto.create({
    data: {
      jobId,
      imageUrl,
      caption,
      createdById: user.id,
    },
  });

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/admin");
}

export async function addJobPartAction(formData: FormData) {
  const user = await requireAppUser();
  const jobId = getString(formData, "jobId");

  if (!jobId) {
    throw new Error("Job ID is required.");
  }

  const job = await getAuthorizedJob(jobId, user.id, user.role);

  const name = getString(formData, "name");
  if (!name) {
    throw new Error("Part name is required.");
  }

  const manufacturer = getString(formData, "manufacturer") || null;
  const model = getString(formData, "model") || null;
  const serialNumber = getString(formData, "serialNumber") || null;
  const barcode = getString(formData, "barcode") || null;
  const warrantyExpiresAt = getDate(formData, "warrantyExpiresAt");
  const installDate = getDate(formData, "installDate");
  const quantity = getInt(formData, "quantity", 1);
  const unitCost = getFloat(formData, "unitCost");
  const notes = getString(formData, "notes") || null;
  const shouldAddToPropertyLibrary = formData.get("addToLibrary") === "on";

  const part = await prisma.jobPart.create({
    data: {
      jobId,
      name,
      manufacturer,
      model,
      serialNumber,
      barcode,
      warrantyExpiresAt,
      installDate,
      quantity,
      unitCost,
      notes,
      source: barcode ? "BARCODE" : "MANUAL",
    },
  });

  if (shouldAddToPropertyLibrary) {
    await prisma.propertyPart.create({
      data: {
        propertyId: job.propertyId,
        installedViaJobId: job.id,
        name: part.name,
        manufacturer: part.manufacturer,
        model: part.model,
        serialNumber: part.serialNumber,
        barcode: part.barcode,
        warrantyExpiresAt: part.warrantyExpiresAt,
        installDate: part.installDate,
        quantity: part.quantity,
        notes: part.notes,
      },
    });
  }

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath(`/properties/${job.propertyId}`);
  revalidatePath("/admin");
}

export async function updateJobStatusAction(formData: FormData) {
  const user = await requireAppUser();
  const jobId = getString(formData, "jobId");
  const rawStatus = getString(formData, "status") as JobStatus;

  if (!jobId) {
    throw new Error("Job ID is required.");
  }

  if (
    rawStatus !== "OPEN" &&
    rawStatus !== "IN_PROGRESS" &&
    rawStatus !== "COMPLETED"
  ) {
    throw new Error("Invalid status.");
  }

  await getAuthorizedJob(jobId, user.id, user.role);

  await prisma.job.update({
    where: { id: jobId },
    data: {
      status: rawStatus,
      completedAt: rawStatus === "COMPLETED" ? new Date() : null,
    },
  });

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/");
  revalidatePath("/admin");
}

export async function assignTechnicianAction(formData: FormData) {
  const admin = await requireAdminUser();
  const jobId = getString(formData, "jobId");
  const technicianId = getString(formData, "technicianId") || null;

  if (!jobId || !admin.companyId) {
    throw new Error("Missing required fields.");
  }

  const job = await prisma.job.findFirst({
    where: {
      id: jobId,
      companyId: admin.companyId,
    },
    select: {
      id: true,
      technicianId: true,
      propertyId: true,
    },
  });

  if (!job) {
    throw new Error("Job not found.");
  }

  if (technicianId) {
    const tech = await prisma.user.findFirst({
      where: {
        id: technicianId,
        companyId: admin.companyId,
        role: "TECHNICIAN",
      },
      select: { id: true },
    });

    if (!tech) {
      throw new Error("Technician not found.");
    }
  }

  await prisma.job.update({
    where: { id: jobId },
    data: { technicianId },
  });

  revalidatePath(`/jobs/${job.id}`);
  revalidatePath("/");
  revalidatePath("/admin");
}
