import Link from "next/link";
import { requireAppUser } from "@/lib/session";

export default async function ProfilePage() {
  const user = await requireAppUser();

  return (
    <main className="rt-page">
      <section className="rt-panel">
        <p className="rt-kicker">Profile</p>
        <h1>{user.name ?? "RepairTrail User"}</h1>
        <p>{user.email}</p>
        <p>
          Role: <strong>{user.role.toLowerCase()}</strong>
        </p>

        <div className="rt-actions">
          <Link className="rt-btn" href="/choose-role">
            Change role
          </Link>
          <Link className="rt-btn" href="/">
            Dashboard
          </Link>
          <a className="rt-btn" href="/auth/logout">
            Log out
          </a>
        </div>
      </section>
    </main>
  );
}
