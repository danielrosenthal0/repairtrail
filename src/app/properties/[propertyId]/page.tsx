import Link from "next/link";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { requireAppUser } from "@/lib/session";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required.");
}
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function formatDate(date: Date | null): string {
  if (!date) return "-";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

type PropertyPageProps = {
  params: Promise<{ propertyId: string }>;
};

export default async function PropertyPage({ params }: PropertyPageProps) {
  const user = await requireAppUser();
  const { propertyId } = await params;

  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    include: {
      jobs: {
        include: {
          technician: true,
          _count: {
            select: {
              parts: true,
              notes: true,
              photos: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      libraryParts: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!property || property.companyId !== user.companyId) {
    return (
      <main className="rt-page">
        <section className="rt-panel">
          <h1>Property not found</h1>
          <Link className="rt-btn" href="/">
            Back
          </Link>
        </section>
      </main>
    );
  }

  const visibleJobs =
    user.role === "ADMIN"
      ? property.jobs
      : property.jobs.filter((job: any) => job.technicianId === user.id);

  return (
    <main className="rt-page">
      <section className="rt-panel">
        <div className="rt-list-head">
          <div>
            <p className="rt-kicker">Property Profile</p>
            <h1>{property.addressLine1}</h1>
            <p>
              {property.city}, {property.state} {property.postalCode}
            </p>
            <p>{property.notes ?? "No property notes yet."}</p>
          </div>
          <div className="rt-actions">
            <Link className="rt-btn" href="/">
              Dashboard
            </Link>
            {user.role === "ADMIN" ? (
              <Link className="rt-btn rt-btn-primary" href="/jobs/new">
                New job
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <section className="rt-panel">
        <h2>Part and Material Library</h2>
        <p>
          This list captures installed components, serials, warranty dates, and
          install history for future service visits.
        </p>

        {property.libraryParts.length === 0 ? (
          <p className="rt-empty">No parts in the property library yet.</p>
        ) : (
          <div className="rt-table-wrap">
            <table className="rt-table">
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Manufacturer / Model</th>
                  <th>Serial</th>
                  <th>Barcode</th>
                  <th>Install Date</th>
                  <th>Warranty</th>
                </tr>
              </thead>
              <tbody>
                {property.libraryParts.map((part: any) => (
                  <tr key={part.id}>
                    <td>{part.name}</td>
                    <td>
                      {part.manufacturer ?? "-"} / {part.model ?? "-"}
                    </td>
                    <td>{part.serialNumber ?? "-"}</td>
                    <td>{part.barcode ?? "-"}</td>
                    <td>{formatDate(part.installDate)}</td>
                    <td>{formatDate(part.warrantyExpiresAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rt-panel">
        <h2>Job Timeline</h2>
        {visibleJobs.length === 0 ? (
          <p className="rt-empty">No visible jobs for this property yet.</p>
        ) : (
          <ul className="rt-feed">
            {visibleJobs.map((job: any) => (
              <li className="rt-feed-item" key={job.id}>
                <div className="rt-list-head">
                  <div>
                    <h3>{job.title}</h3>
                    <p>Status: {job.status.replace("_", " ")}</p>
                    <p>
                      Technician: {job.technician?.name ?? job.technician?.email ?? "Unassigned"}
                    </p>
                    <p>
                      {job._count.parts} parts, {job._count.photos} photos, {job._count.notes} notes
                    </p>
                  </div>
                  <div className="rt-actions">
                    <Link className="rt-btn" href={`/jobs/${job.id}`}>
                      Open job
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
