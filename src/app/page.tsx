import { auth0 } from "@/lib/auth0";
import './globals.css';

export default async function Home() {
  const session = await auth0.getSession();

  if (!session) {
    return (
      <main>
        <h1>RepairTrail</h1>
        <a href="/auth/login?screen_hint=signup">
          <button>Sign up</button>
        </a>
        <a href="/auth/login">
          <button>Log in</button>
        </a>
        <a href="/profile">
          <button>View Profile</button>
        </a>
      </main>
    );
  }

  return (
    <main>
      <h1>RepairTrail</h1>
      <h1>Welcome, {session.user.name}!</h1>
      <a href="/profile">
        <button>View Profile</button>
      </a>
      <p>
        <a href="/auth/logout">
          <button>Log out</button>
        </a>
      </p>
    </main>
  );
}