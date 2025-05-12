
import { auth0 } from "@/lib/auth0";

export default async function Home() {
  const session = await auth0.getSession();

  if (!session) {
    return (
      <main>
        <div className="container mx-auto p-6 max-w-2xl">
          <h1 className="text-3xl font-bold mb-6">RepairTrail</h1>
          <a href="/auth/login?screen_hint=signup">
            <button>Sign up</button>
          </a>
          <a href="/auth/login">
            <button>Log in</button>
          </a>
          <a href="/profile">
            <button>View Profile</button>
          </a>
        </div>
        
      </main>
    );
  }

  return (
    <main>
       <div className="container mx-auto p-6 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">RepairTrail</h1>
      <h1 className="text-3xl font-bold mb-6">Welcome, {session.user.name}!</h1>
      <a href="/profile"           className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
>
        <button>View Profile</button>
      </a>
      <p>
        <a href="/auth/logout"           className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
>
          <button>Log out</button>
        </a>
      </p>
      </div>
    </main>
  );
}