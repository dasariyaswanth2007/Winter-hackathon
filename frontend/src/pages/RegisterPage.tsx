import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { UserRole, VolunteerProfile } from '../types/domain';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

const SERVICE_AREA_OPTIONS = [
  'North District',
  'Central District',
  'East District',
  'West End',
  'South Harbor',
  'Lower East',
  'Midtown East',
];

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRole = (searchParams.get('role') as UserRole | null) || 'VOLUNTEER';

  const { registerAccount } = useAuth();
  const { notify } = usePlatform();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>(
    ['ADMIN', 'VOLUNTEER', 'CENTRE_STAFF', 'SHELTER_COORDINATOR'].includes(initialRole)
      ? initialRole
      : 'VOLUNTEER'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organisationName, setOrganisationName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [latitude, setLatitude] = useState('40.745');
  const [longitude, setLongitude] = useState('-73.980');
  const [capacity, setCapacity] = useState('100');
  const [isPrivateAddress, setIsPrivateAddress] = useState(false);
  const [serviceAreas, setServiceAreas] = useState<string[]>(['Central District']);
  const [vehicleType, setVehicleType] = useState<VolunteerProfile['vehicleType']>('CAR');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const toggleArea = (area: string) => {
    setServiceAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      (role === 'CENTRE_STAFF' || role === 'SHELTER_COORDINATOR') &&
      !organisationName.trim()
    ) {
      setError('Organisation name is required for collection centres and shelters.');
      return;
    }

    setLoading(true);
    try {
      const created = await registerAccount({
        name,
        email,
        password,
        role,
        organisationName: organisationName.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        latitude: Number(latitude) || 40.745,
        longitude: Number(longitude) || -73.98,
        capacityOrStockTarget: Number(capacity) || 100,
        isPrivateAddress,
        serviceAreas,
        vehicleType,
      });
      notify({
        variant: 'success',
        title: 'Account registered',
        description:
          role === 'CENTRE_STAFF' || role === 'SHELTER_COORDINATOR'
            ? 'Organisation created and awaiting Administrator approval.'
            : 'Welcome to Blanket Run.',
      });
      navigate(getDefaultRouteForRole(created.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 dark:bg-navy-950">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link
            to="/login"
            className="text-xs font-medium text-arctic-600 hover:underline dark:text-arctic-400"
          >
            Already have an account? Sign in
          </Link>
        </div>

        <Card padding="lg">
          <h1 className="text-xl font-bold text-navy-900 dark:text-white">
            Register for Blanket Run
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create an operational account. New shelters and collection centres require
            administrator approval before requesting or dispatching stock.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Operational Role
              </label>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-4">
                {[
                  { id: 'VOLUNTEER' as UserRole, label: 'Volunteer' },
                  { id: 'CENTRE_STAFF' as UserRole, label: 'Collection Centre' },
                  { id: 'SHELTER_COORDINATOR' as UserRole, label: 'Shelter / NGO' },
                  { id: 'ADMIN' as UserRole, label: 'Administrator' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRole(opt.id)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      role === opt.id
                        ? 'border-navy-900 bg-navy-900 text-white dark:border-ice-400 dark:bg-ice-500 dark:text-navy-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Samira Khan"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="samira@relief.org"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Password (min 6 characters) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            {(role === 'CENTRE_STAFF' || role === 'SHELTER_COORDINATOR') && (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-navy-950/60">
                <p className="text-xs font-semibold text-navy-900 dark:text-white">
                  {role === 'SHELTER_COORDINATOR'
                    ? 'Shelter / NGO Details'
                    : 'Collection Centre Details'}
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Organisation Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={organisationName}
                      onChange={(e) => setOrganisationName(e.target.value)}
                      placeholder={
                        role === 'SHELTER_COORDINATOR'
                          ? 'Winter Haven Shelter'
                          : 'Westside Campus Hub'
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      District / City *
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="North District"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="250 Pine Street, Suite 100"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Target Stock Capacity
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={capacity}
                      onChange={(e) => setCapacity(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                    />
                  </div>
                </div>
                {role === 'SHELTER_COORDINATOR' && (
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={isPrivateAddress}
                      onChange={(e) => setIsPrivateAddress(e.target.checked)}
                    />
                    Keep shelter street address restricted from public map & unauthorized roles
                  </label>
                )}
              </div>
            )}

            {role === 'VOLUNTEER' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Vehicle Type
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) =>
                      setVehicleType(e.target.value as VolunteerProfile['vehicleType'])
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                  >
                    <option value="BIKE">Cargo Bike / Small Pack</option>
                    <option value="CAR">Sedan / Hatchback</option>
                    <option value="VAN">Cargo Van / SUV</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Preferred Service Areas
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SERVICE_AREA_OPTIONS.map((area) => {
                      const selected = serviceAreas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          onClick={() => toggleArea(area)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                            selected
                              ? 'bg-arctic-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-navy-800 dark:text-slate-300'
                          }`}
                        >
                          {area}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={loading}
              leftIcon={<UserPlus className="h-4 w-4" />}
            >
              Create Account
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};

