import Link from "next/link";
import { setRoleAction } from "@/app/actions";
import { requireAppUser } from "@/lib/session";

export default async function ChooseRolePage() {
  const user = await requireAppUser();

  return (
    <main className="rt-page">
      <section className="rt-panel">
        <p className="rt-kicker">Account Setup</p>
        <h1>Choose your working role</h1>
        <p>
          You can switch any time. Admins assign jobs and monitor company activity.
          Technicians run field workflows.
        </p>

        <div className="rt-role-grid">
          <form action={setRoleAction} className="rt-card">
            <input type="hidden" name="role" value="ADMIN" />
            <h2>Admin</h2>
            <p>Create jobs, assign technicians, and view company-wide history.</p>
            <button className="rt-btn rt-btn-primary" type="submit">
              Continue as admin
            </button>
          </form>

          <form action={setRoleAction} className="rt-card">
            <input type="hidden" name="role" value="TECHNICIAN" />
            <h2>Technician</h2>
            <p>View assigned jobs and add parts, notes, and photos from the field.</p>
            <button className="rt-btn rt-btn-primary" type="submit">
              Continue as technician
            </button>
          </form>
        </div>

        <p>
          Current role: <strong>{user.role.toLowerCase()}</strong>
        </p>
        <Link className="rt-btn" href="/">
          Back to dashboard
        </Link>
      </section>
    </main>
  );
}
