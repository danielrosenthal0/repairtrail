"use client";

import { useUser } from '@auth0/nextjs-auth0/client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface DbUser {
  id: string;
  auth0Id: string;
  email: string;
  name: string | null;
  picture: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function ProfilePage() {
  const { user, error, isLoading } = useUser();
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [syncStatus, setSyncStatus] = useState('idle');
  const router = useRouter();

  useEffect(() => {
    // Sync user with database when Auth0 user is loaded
    const syncUserWithDatabase = async () => {
      if (!user) return;
      
      try {
        setSyncStatus('syncing');
        
        const response = await fetch('/api/profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          }
        });
        
        if (!response.ok) {
          throw new Error('Failed to sync user profile');
        }
        
        const syncedUser = await response.json();
        setDbUser(syncedUser);
        setSyncStatus('synced');
      } catch (error) {
        console.error('Error syncing user with database:', error);
        setSyncStatus('error');
      }
    };
    
    if (user) {
      syncUserWithDatabase();
    }
  }, [user]);
  
  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;
  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <h1 className="text-2xl font-bold mb-4">You need to sign in to view this page</h1>
        <button
          onClick={() => router.push('/auth/login')}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6">Your Profile</h1>
      
      <div className="bg-white shadow-md rounded-lg p-6 mb-6">
        <div className="flex items-center mb-4">
          {user.picture && (
            <img
              src={user.picture}
              alt="Profile"
              className="w-16 h-16 rounded-full mr-4"
            />
          )}
          <div>
            <h2 className="text-xl font-semibold">{user.name}</h2>
            <p className="text-gray-600">{user.email}</p>
          </div>
        </div>
        
        <div className="mt-4 pt-4 border-t">
          <h3 className="text-lg font-medium mb-2">Auth0 Data</h3>
          <pre className="bg-gray-100 p-3 rounded text-sm overflow-auto">
            {JSON.stringify(user, null, 2)}
          </pre>
        </div>
        
        {dbUser && (
          <div className="mt-4 pt-4 border-t">
            <h3 className="text-lg font-medium mb-2">Database Data</h3>
            <pre className="bg-gray-100 p-3 rounded text-sm overflow-auto">
              {JSON.stringify(dbUser, null, 2)}
            </pre>
          </div>
        )}
        
        <div className="mt-6">
          <p className="text-sm text-gray-500">
            Sync status: {syncStatus === 'synced' ? '✓ Synced with database' : syncStatus}
          </p>
        </div>
      </div>
      
        <Link
          href="/api/auth/logout"
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
        >
          Log Out
        </Link>
        <button
          onClick={() => router.push('/')}
          className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
        >
          Back to Home
        </button>
      </div>
  );
}