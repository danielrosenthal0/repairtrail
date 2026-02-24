import Link from "next/link";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  addJobNoteAction,
  addJobPartAction,
  addJobPhotoAction,
  assignTechnicianAction,
  updateJobStatusAction,
} from "@/app/actions";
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

type JobPageProps = {
  params: Promise<{ jobId: string }>;
};

export default async function JobPage({ params }: JobPageProps) {
  const user = await requireAppUser();
  const { jobId } = await params;

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      property: true,
      technician: true,
      notes: {
        include: {
          createdBy: true,
        },
        orderBy: { createdAt: "desc" },
      },
      photos: {
        include: {
          createdBy: true,
        },
        orderBy: { createdAt: "desc" },
      },
      parts: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!job || job.companyId !== user.companyId) {
    return (
      <main className="rt-page">
        <section className="rt-panel">
          <h1>Job not found</h1>
          <Link className="rt-btn" href="/">
            Back
          </Link>
        </section>
      </main>
    );
  }

  const canAccess = user.role === "ADMIN" || job.technicianId === user.id;
  if (!canAccess) {
    return (
      <main className="rt-page">
        <section className="rt-panel">
          <h1>Access denied</h1>
          <p>This job is not assigned to your account.</p>
          <Link className="rt-btn" href="/">
            Back
          </Link>
        </section>
      </main>
    );
  }

  const technicians =
    user.role === "ADMIN"
      ? await prisma.user.findMany({
          where: {
            companyId: user.companyId ?? undefined,
            role: "TECHNICIAN",
          },
          orderBy: { name: "asc" },
        })
      : [];

  return (
    <main className="rt-page">
      <section className="rt-panel">
        <div className="rt-list-head">
          <div>
            <p className="rt-kicker">Job Workspace</p>
            <h1>{job.title}</h1>
            <p>
              {job.property.addressLine1}, {job.property.city}, {job.property.state} {job.property.postalCode}
            </p>
          </div>
          <div className="rt-actions">
            <Link className="rt-btn" href={`/properties/${job.propertyId}`}>
              Property history
            </Link>
            <Link className="rt-btn" href="/">
              Dashboard
            </Link>
          </div>
        </div>

        <div className="rt-card-grid">
          <article className="rt-card">
            <h2>Job details</h2>
            <p>Status: {job.status.replace("_", " ")}</p>
            <p>Scheduled: {formatDate(job.scheduledFor)}</p>
            <p>Completed: {formatDate(job.completedAt)}</p>
            <p>Technician: {job.technician?.name ?? job.technician?.email ?? "Unassigned"}</p>
            <p>Description: {job.description ?? "-"}</p>

            <form action={updateJobStatusAction} className="rt-inline-form">
              <input type="hidden" name="jobId" value={job.id} />
              <select name="status" defaultValue={job.status}>
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN PROGRESS</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
              <button className="rt-btn rt-btn-primary" type="submit">
                Update status
              </button>
            </form>

            {user.role === "ADMIN" ? (
              <form action={assignTechnicianAction} className="rt-inline-form">
                <input type="hidden" name="jobId" value={job.id} />
                <select name="technicianId" defaultValue={job.technicianId ?? ""}>
                  <option value="">Unassigned</option>
                  {technicians.map((technician: any) => (
                    <option key={technician.id} value={technician.id}>
                      {technician.name ?? technician.email}
                    </option>
                  ))}
                </select>
                <button className="rt-btn" type="submit">
                  Save assignment
                </button>
              </form>
            ) : null}
          </article>

          <article className="rt-card">
            <h2>Add part or material</h2>
            <p>
              Barcode field is scan-ready for mobile workflows. For now, paste or
              type barcode values from scanner input.
            </p>
            <form action={addJobPartAction} className="rt-form-grid">
              <input type="hidden" name="jobId" value={job.id} />
              <label>
                Part name
                <input name="name" placeholder="Capacitor 45/5 uF" required />
              </label>
              <label>
                Barcode (scan/manual)
                <input name="barcode" inputMode="numeric" placeholder="0123456789012" />
              </label>
              <label>
                Manufacturer
                <input name="manufacturer" placeholder="Titan" />
              </label>
              <label>
                Model
                <input name="model" placeholder="TRCFD455" />
              </label>
              <label>
                Serial number
                <input name="serialNumber" placeholder="SN-12345" />
              </label>
              <label>
                Quantity
                <input name="quantity" type="number" min={1} defaultValue={1} />
              </label>
              <label>
                Unit cost (USD)
                <input name="unitCost" type="number" step="0.01" min={0} />
              </label>
              <label>
                Install date
                <input name="installDate" type="date" />
              </label>
              <label>
                Warranty expires
                <input name="warrantyExpiresAt" type="date" />
              </label>
              <label>
                Notes
                <textarea name="notes" placeholder="Installed on condenser unit." />
              </label>
              <label className="rt-check">
                <input name="addToLibrary" type="checkbox" defaultChecked />
                Add this item to property part library
              </label>
              <button className="rt-btn rt-btn-primary" type="submit">
                Save part
              </button>
            </form>
          </article>

          <article className="rt-card">
            <h2>Add photo</h2>
            <form action={addJobPhotoAction} className="rt-form-grid">
              <input type="hidden" name="jobId" value={job.id} />
              <label>
                Photo URL
                <input name="imageUrl" type="url" placeholder="https://..." required />
              </label>
              <label>
                Caption
                <input name="caption" placeholder="Before replacing contactor" />
              </label>
              <button className="rt-btn rt-btn-primary" type="submit">
                Attach photo
              </button>
            </form>
          </article>

          <article className="rt-card">
            <h2>Add note</h2>
            <form action={addJobNoteAction} className="rt-form-grid">
              <input type="hidden" name="jobId" value={job.id} />
              <label>
                Field note
                <textarea
                  name="content"
                  placeholder="Found weak blower motor capacitor, replaced and tested system."
                  required
                />
              </label>
              <button className="rt-btn rt-btn-primary" type="submit">
                Save note
              </button>
            </form>
          </article>
        </div>
      </section>

      <section className="rt-panel">
        <h2>Parts used on this job</h2>
        {job.parts.length === 0 ? (
          <p className="rt-empty">No parts added yet.</p>
        ) : (
          <div className="rt-table-wrap">
            <table className="rt-table">
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Barcode</th>
                  <th>Serial</th>
                  <th>Qty</th>
                  <th>Install</th>
                </tr>
              </thead>
              <tbody>
                {job.parts.map((part: any) => (
                  <tr key={part.id}>
                    <td>{part.name}</td>
                    <td>{part.barcode ?? "-"}</td>
                    <td>{part.serialNumber ?? "-"}</td>
                    <td>{part.quantity}</td>
                    <td>{formatDate(part.installDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rt-panel">
        <h2>Photos</h2>
        {job.photos.length === 0 ? (
          <p className="rt-empty">No photos yet.</p>
        ) : (
          <ul className="rt-feed">
            {job.photos.map((photo: any) => (
              <li key={photo.id} className="rt-feed-item">
                <a href={photo.imageUrl} target="_blank" rel="noreferrer">
                  {photo.caption ?? photo.imageUrl}
                </a>
                <p>
                  Added by {photo.createdBy?.name ?? photo.createdBy?.email ?? "Unknown"} on {" "}
                  {formatDate(photo.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rt-panel">
        <h2>Notes</h2>
        {job.notes.length === 0 ? (
          <p className="rt-empty">No notes yet.</p>
        ) : (
          <ul className="rt-feed">
            {job.notes.map((note: any) => (
              <li className="rt-feed-item" key={note.id}>
                <p>{note.content}</p>
                <p>
                  {note.createdBy?.name ?? note.createdBy?.email ?? "Unknown"} at {formatDate(note.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
