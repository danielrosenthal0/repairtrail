import Link from "next/link";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCurrentAppUser } from "@/lib/session";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required.");
}
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function formatDate(date: Date | null): string {
  if (!date) return "Not scheduled";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function HomePage() {
  const user = await getCurrentAppUser();

  if (!user) {
    return (
      <main className="rt-page">
        <section className="rt-hero">
          <p className="rt-kicker">RepairTrail MVP</p>
          <h1>HVAC job history that technicians can trust in the field.</h1>
          <p>
            Track jobs, parts, photos, and install history per property so repeat
            service calls are faster and more accurate.
          </p>
          <div className="rt-actions">
            <a className="rt-btn rt-btn-primary" href="/auth/login?screen_hint=signup">
              Create account
            </a>
            <a className="rt-btn" href="/auth/login">
              Log in
            </a>
          </div>
        </section>
      </main>
    );
  }

  const jobs = await prisma.job.findMany({
    where: {
      companyId: user.companyId ?? undefined,
      ...(user.role === "TECHNICIAN" ? { technicianId: user.id } : {}),
    },
    include: {
      property: true,
      technician: {
        select: {
          name: true,
          email: true,
        },
      },
      _count: {
        select: {
          notes: true,
          parts: true,
          photos: true,
        },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 12,
  });

  const technicianCount =
    user.role === "ADMIN" && user.companyId
      ? await prisma.user.count({
          where: {
            companyId: user.companyId,
            role: "TECHNICIAN",
          },
        })
      : 0;

  return (
    <main className="rt-page">
      <header className="rt-header">
        <div>
          <p className="rt-kicker">RepairTrail HVAC</p>
          <h1>{user.role === "ADMIN" ? "Admin Dashboard" : "Technician Dashboard"}</h1>
          <p>
            Signed in as {user.name ?? user.email} ({user.role.toLowerCase()})
          </p>
        </div>
        <div className="rt-actions">
          <Link className="rt-btn" href="/choose-role">
            Switch role
          </Link>
          {user.role === "ADMIN" ? (
            <Link className="rt-btn rt-btn-primary" href="/jobs/new">
              Create job
            </Link>
          ) : null}
          <a className="rt-btn" href="/auth/logout">
            Log out
          </a>
        </div>
      </header>

      {user.role === "ADMIN" ? (
        <section className="rt-stats-grid">
          <article className="rt-stat-card">
            <h3>Open Jobs</h3>
            <p>{jobs.filter((job: any) => job.status !== "COMPLETED").length}</p>
          </article>
          <article className="rt-stat-card">
            <h3>Total Jobs</h3>
            <p>{jobs.length}</p>
          </article>
          <article className="rt-stat-card">
            <h3>Technicians</h3>
            <p>{technicianCount}</p>
          </article>
          <article className="rt-stat-card">
            <h3>Admin View</h3>
            <p>
              <Link href="/admin">Open full overview</Link>
            </p>
          </article>
        </section>
      ) : null}

      <section className="rt-list">
        <div className="rt-list-head">
          <h2>{user.role === "ADMIN" ? "Company Jobs" : "My Assigned Jobs"}</h2>
          {user.role === "ADMIN" ? <Link href="/admin">View all</Link> : null}
        </div>

        {jobs.length === 0 ? (
          <p className="rt-empty">No jobs yet. Create one to start tracking history.</p>
        ) : (
          <div className="rt-card-grid">
            {jobs.map((job: any) => (
              <article className="rt-card" key={job.id}>
                <div className="rt-card-top">
                  <p className="rt-badge">{job.status.replace("_", " ")}</p>
                  <p>{formatDate(job.scheduledFor)}</p>
                </div>
                <h3>{job.title}</h3>
                <p>
                  {job.property.addressLine1}, {job.property.city}, {job.property.state}{" "}
                  {job.property.postalCode}
                </p>
                <p>
                  Tech: {job.technician?.name ?? job.technician?.email ?? "Unassigned"}
                </p>
                <p>
                  {job._count.parts} parts, {job._count.notes} notes, {job._count.photos} photos
                </p>
                <div className="rt-actions">
                  <Link className="rt-btn" href={`/jobs/${job.id}`}>
                    Open job
                  </Link>
                  <Link className="rt-btn" href={`/properties/${job.propertyId}`}>
                    Property log
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
