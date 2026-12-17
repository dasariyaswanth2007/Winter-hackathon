import React, { useState } from 'react';
import { ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';

export const ProfilePage: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const { notify } = usePlatform();
  const [name, setName] = useState(user?.name || '');

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ name });
    notify({ variant: 'success', title: 'Profile updated' });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">User Profile</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage your identity details and inspect role permissions.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Account Details"
          action={<UserIcon className="h-5 w-5 text-arctic-600" />}
        />
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium">Display Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Email</label>
              <input
                type="text"
                disabled
                value={user.email}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500 dark:border-slate-800 dark:bg-navy-950"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="info">Role: {user.role}</Badge>
            <Badge variant="success">Status: {user.status}</Badge>
            {user.organisationName && (
              <Badge variant="teal">Organisation: {user.organisationName}</Badge>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-navy-950 dark:text-slate-300">
            <p className="flex items-center gap-1.5 font-semibold text-navy-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-arctic-600" />
              Role-Based Access Enforcement
            </p>
            <p className="mt-1">
              Role assignment cannot be escalated from the client UI. Spring Boot validates
              Cognito JWT claims on every protected API call.
            </p>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary">
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

