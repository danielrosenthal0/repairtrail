import Link from "next/link";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { requireAdminUser } from "@/lib/session";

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

export default async function AdminPage() {
  const admin = await requireAdminUser();

  const [jobCounts, technicians, properties, latestJobs] = await Promise.all([
    prisma.job.groupBy({
      by: ["status"],
      where: { companyId: admin.companyId ?? undefined },
      _count: true,
    }),
    prisma.user.count({
      where: {
        companyId: admin.companyId ?? undefined,
        role: "TECHNICIAN",
      },
    }),
    prisma.property.count({
      where: {
        companyId: admin.companyId ?? undefined,
      },
    }),
    prisma.job.findMany({
      where: {
        companyId: admin.companyId ?? undefined,
      },
      include: {
        property: true,
        technician: true,
        _count: {
          select: {
            parts: true,
            notes: true,
            photos: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 25,
    }),
  ]);

  const countByStatus: Record<string, number> = {
    OPEN: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
  };

  for (const item of jobCounts) {
    countByStatus[item.status] = item._count;
  }

  return (
    <main className="rt-page">
      <section className="rt-panel">
        <div className="rt-list-head">
          <div>
            <p className="rt-kicker">Company Overview</p>
            <h1>Admin dashboard</h1>
            <p>Track operational health, assignment flow, and latest field updates.</p>
          </div>
          <div className="rt-actions">
            <Link className="rt-btn rt-btn-primary" href="/jobs/new">
              Create job
            </Link>
            <Link className="rt-btn" href="/">
              Main dashboard
            </Link>
          </div>
        </div>

        <div className="rt-stats-grid">
          <article className="rt-stat-card">
            <h3>Open</h3>
            <p>{countByStatus.OPEN}</p>
          </article>
          <article className="rt-stat-card">
            <h3>In Progress</h3>
            <p>{countByStatus.IN_PROGRESS}</p>
          </article>
          <article className="rt-stat-card">
            <h3>Completed</h3>
            <p>{countByStatus.COMPLETED}</p>
          </article>
          <article className="rt-stat-card">
            <h3>Technicians</h3>
            <p>{technicians}</p>
          </article>
          <article className="rt-stat-card">
            <h3>Properties</h3>
            <p>{properties}</p>
          </article>
          <article className="rt-stat-card">
            <h3>Total Jobs</h3>
            <p>{latestJobs.length}</p>
          </article>
        </div>
      </section>

      <section className="rt-panel">
        <h2>Latest jobs and activity</h2>
        {latestJobs.length === 0 ? (
          <p className="rt-empty">No jobs found for this company.</p>
        ) : (
          <div className="rt-table-wrap">
            <table className="rt-table">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Status</th>
                  <th>Property</th>
                  <th>Technician</th>
                  <th>Artifacts</th>
                  <th>Updated</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {latestJobs.map((job) => (
                  <tr key={job.id}>
                    <td>{job.title}</td>
                    <td>{job.status.replace("_", " ")}</td>
                    <td>
                      {job.property.addressLine1}, {job.property.city}, {job.property.state}
                    </td>
                    <td>{job.technician?.name ?? job.technician?.email ?? "Unassigned"}</td>
                    <td>
                      {job._count.parts} parts / {job._count.photos} photos / {job._count.notes} notes
                    </td>
                    <td>{formatDate(job.updatedAt)}</td>
                    <td>
                      <Link className="rt-btn" href={`/jobs/${job.id}`}>
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
