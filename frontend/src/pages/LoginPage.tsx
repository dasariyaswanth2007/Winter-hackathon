import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '../contexts/AuthContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';

export const LoginPage: React.FC = () => {
  const { loginWithEmail, requestPasswordReset, authMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetResult, setResetResult] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const signedUser = await loginWithEmail(email, password);
      navigate(from || getDefaultRouteForRole(signedUser.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetResult(null);
    try {
      const msg = await requestPasswordReset(resetEmail);
      setResetResult(msg);
    } catch (err) {
      setResetResult(err instanceof Error ? err.message : 'Unable to send reset.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8 dark:bg-navy-950">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Badge variant={authMode === 'cognito' ? 'success' : 'info'}>
            {authMode === 'cognito' ? 'Amazon Cognito' : 'Local Auth'}
          </Badge>
        </div>

        <Card padding="lg">
          <h1 className="text-xl font-bold text-navy-900 dark:text-white">
            Sign in to Blanket Run
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Access your role-based coordination workspace.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organisation.org"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-ice-500 focus:outline-none focus:ring-2 focus:ring-ice-500/20 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="text-xs font-medium text-arctic-600 hover:underline dark:text-arctic-400"
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-ice-500 focus:outline-none focus:ring-2 focus:ring-ice-500/20 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={loading}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Sign In
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              New to the platform? Register as an Administrator, Collection Centre, Shelter, or Volunteer:
            </p>
            <Link to="/register" className="mt-3 block">
              <Button
                variant="outline"
                className="w-full"
                leftIcon={<UserPlus className="h-4 w-4" />}
              >
                Create Account
              </Button>
            </Link>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-lg bg-ice-50 p-2.5 text-[11px] text-navy-800 dark:bg-navy-800/70 dark:text-ice-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-arctic-600 dark:text-arctic-400" />
            <span>
              Role permissions are enforced by the backend authorization layer using your authenticated session.
            </span>
          </div>
        </Card>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => {
          setForgotOpen(false);
          setResetResult(null);
        }}
        title="Reset Password"
        subtitle="Account password recovery"
        maxWidth="md"
      >
        <form onSubmit={handleForgotSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Registered Email
            </label>
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="you@organisation.org"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
          </div>
          {resetResult && (
            <div className="rounded-lg border border-ice-200 bg-ice-50 p-3 text-xs text-navy-900 dark:border-navy-700 dark:bg-navy-800 dark:text-ice-100">
              {resetResult}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>
              Close
            </Button>
            <Button type="submit" variant="primary">
              Send Reset Code
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

