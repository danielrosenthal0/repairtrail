import Link from "next/link";
import { PrismaClient, User, Property } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createJobAction } from "@/app/actions";
import { requireAdminUser } from "@/lib/session";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required.");
}
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

export default async function NewJobPage() {
  const admin = await requireAdminUser();

  const [properties, technicians] = await Promise.all([
    prisma.property.findMany({
      where: { companyId: admin.companyId ?? undefined },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.user.findMany({
      where: {
        companyId: admin.companyId ?? undefined,
        role: "TECHNICIAN",
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <main className="rt-page">
      <section className="rt-panel">
        <p className="rt-kicker">Phase 1 MVP</p>
        <h1>Create and assign HVAC job</h1>
        <p>
          Choose an existing property or create a new one, then assign the job to
          a technician.
        </p>

        <form action={createJobAction} className="rt-form-grid">
          <label>
            Job title
            <input name="title" placeholder="Spring PM - HVAC Unit" required />
          </label>
          <label>
            Description
            <textarea name="description" placeholder="Scope, symptoms, and context" />
          </label>
          <label>
            Scheduled for
            <input name="scheduledFor" type="datetime-local" />
          </label>

          <label>
            Assign technician
            <select name="technicianId" defaultValue="">
              <option value="">Unassigned</option>
              {technicians.map((technician: User) => (
                <option key={technician.id} value={technician.id}>
                  {technician.name ?? technician.email}
                </option>
              ))}
            </select>
          </label>

          <label>
            Existing property
            <select name="propertyId" defaultValue="">
              <option value="">Create new property</option>
              {properties.map((property: Property) => (
                <option key={property.id} value={property.id}>
                  {property.addressLine1}, {property.city}, {property.state} {property.postalCode}
                </option>
              ))}
            </select>
          </label>

          <h2>New property fields (required only if no existing property selected)</h2>
          <label>
            Address line 1
            <input name="addressLine1" placeholder="123 Main St" />
          </label>
          <label>
            Address line 2
            <input name="addressLine2" placeholder="Apt, suite, etc." />
          </label>
          <label>
            City
            <input name="city" placeholder="Austin" />
          </label>
          <label>
            State
            <input name="state" placeholder="TX" maxLength={2} />
          </label>
          <label>
            Postal code
            <input name="postalCode" placeholder="78701" />
          </label>
          <label>
            Property notes
            <textarea
              name="propertyNotes"
              placeholder="Gate code, homeowner contact, equipment access notes"
            />
          </label>

          <div className="rt-actions">
            <button className="rt-btn rt-btn-primary" type="submit">
              Create job
            </button>
            <Link className="rt-btn" href="/">
              Cancel
            </Link>
          </div>
        </form>
      </section>
    </main>
  );
}
