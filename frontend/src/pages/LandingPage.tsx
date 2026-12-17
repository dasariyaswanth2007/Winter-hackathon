import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  MapPin,
  Moon,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Snowflake,
  Sun,
  Truck,
  Users,
} from 'lucide-react';
import { useAuth, getDefaultRouteForRole } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { useTheme } from '../contexts/ThemeContext';
import { env } from '../config/env';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { ITEM_CATEGORY_LABELS } from '../utils/formatters';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const { state } = usePlatform();
  const { theme, toggleTheme } = useTheme();
  const [infoModal, setInfoModal] = useState<'about' | 'privacy' | 'contact' | null>(null);

  const metrics = useMemo(() => {
    const centres = state.organisations.filter(
      (o) => o.type === 'COLLECTION_CENTRE' && o.approvalStatus === 'APPROVED'
    );
    const shelters = state.organisations.filter(
      (o) => o.type === 'SHELTER' && o.approvalStatus === 'APPROVED'
    );
    const totalItemsCollected = state.donations.reduce((s, d) => s + d.quantityReceived, 0);
    const totalDelivered = state.donations.reduce((s, d) => s + d.quantityDelivered, 0);
    const activeVolunteers = state.volunteers.filter((v) => v.isAvailable).length;
    const availableTasks = state.tasks.filter((t) => t.status === 'AVAILABLE');
    const completedDeliveries = state.tasks.filter(
      (t) => t.status === 'RECEIPT_CONFIRMED' || t.status === 'DELIVERED'
    ).length;

    return {
      centres,
      shelters,
      totalItemsCollected,
      totalDelivered,
      activeVolunteers,
      availableTasks,
      completedDeliveries,
    };
  }, [state]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-navy-950/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <a href="#how-it-works" className="hover:text-navy-900 dark:hover:text-white">
              How It Works
            </a>
            <a href="#centres" className="hover:text-navy-900 dark:hover:text-white">
              Collection Centres
            </a>
            <a href="#shelters" className="hover:text-navy-900 dark:hover:text-white">
              Shelters
            </a>
            <a href="#intelligence" className="hover:text-navy-900 dark:hover:text-white">
              Winter Intelligence
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link to={getDefaultRouteForRole(user.role)}>
                <Button variant="primary" size="sm" leftIcon={<ArrowRight className="h-4 w-4" />}>
                  Open Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register?role=VOLUNTEER" className="hidden sm:inline-flex">
                  <Button variant="teal" size="sm">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-slate-200 bg-navy-950 text-white dark:border-slate-800">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-ice-400/30 bg-navy-900/90 px-3 py-1 text-xs font-medium text-ice-200">
              <Snowflake className="h-3.5 w-3.5 text-arctic-400" />
              <span>Cloud-Native Winter Relief Logistics • AWS Ready</span>
            </div>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-tight">
              Every Donation. Every Delivery. Every Life Matters.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Blanket Run replaces fragmented spreadsheets and messaging groups with one
              auditable winter-relief coordination platform—connecting collection centres,
              verified shelters, and volunteer couriers from intake to confirmed receipt.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register?role=VOLUNTEER">
                <Button variant="teal" size="lg" leftIcon={<Truck className="h-4 w-4" />}>
                  Register as Volunteer
                </Button>
              </Link>
              <Link to="/register?role=CENTRE_STAFF">
                <Button variant="secondary" size="lg" leftIcon={<PackageCheck className="h-4 w-4" />}>
                  Register Donation Centre
                </Button>
              </Link>
              <Link to="/register?role=SHELTER_COORDINATOR">
                <Button
                  variant="outline"
                  size="lg"
                  className="!border-slate-600 !bg-navy-900 !text-white hover:!bg-navy-800"
                  leftIcon={<Building2 className="h-4 w-4" />}
                >
                  Register Shelter
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  variant="ghost"
                  size="lg"
                  className="!text-ice-200 hover:!bg-navy-800 hover:!text-white"
                >
                  Sign In →
                </Button>
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-arctic-400" />
                Zero Negative Inventory Guarantees
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-arctic-400" />
                Atomic Double-Claim Prevention
              </span>
              <span className="flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-arctic-400" />
                End-to-End QR Custody Trail
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-navy-900/95 p-6 shadow-elevated">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-arctic-400">
                    Live Operational Metrics
                  </p>
                  <p className="mt-0.5 text-sm text-slate-300">
                    Aggregated directly from verified platform records
                  </p>
                </div>
                <Badge variant={env.apiMode === 'api' ? 'success' : 'info'}>
                  {env.apiMode === 'api' ? 'API Connected' : 'Local Mode'}
                </Badge>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-4">
                  <p className="text-xs text-slate-400">Items Collected</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {metrics.totalItemsCollected}
                  </p>
                  <p className="mt-0.5 text-[11px] text-arctic-400">
                    Across {state.donations.length} batch(es)
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-4">
                  <p className="text-xs text-slate-400">Items Delivered</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {metrics.totalDelivered}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-400">
                    {metrics.completedDeliveries} completed run(s)
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-4">
                  <p className="text-xs text-slate-400">Approved Shelters</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {metrics.shelters.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {metrics.centres.length} collection hub(s)
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-4">
                  <p className="text-xs text-slate-400">Ready Volunteers</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {metrics.activeVolunteers}
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-300">
                    {metrics.availableTasks.length} open task(s)
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-slate-800 bg-navy-950/80 p-3.5 text-xs text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">
                    Setting up a new relief workspace?
                  </span>
                  <Link
                    to="/register?role=ADMIN"
                    className="font-semibold text-arctic-400 hover:text-arctic-300"
                  >
                    Create Admin →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <Badge variant="teal">Operational Workflow</Badge>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl dark:text-white">
            Solving winter drive coordination failures
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Manual winter drives fail when stock counts go stale, two volunteers arrive for
            the same pickup, or shelters receive items they already covered. Blanket Run
            enforces transactional accountability at every step.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Register & Tag Batches',
              desc: 'Collection centres log blankets, jackets, and thermal kits with condition inspection and unique QR codes.',
            },
            {
              step: '02',
              title: 'Publish Shelter Needs',
              desc: 'Approved shelters submit prioritized item requests with required-by dates and live inventory tracking.',
            },
            {
              step: '03',
              title: 'Explainable Smart Match',
              desc: 'Rule-based engine scores compatible batches by urgency, distance, and remaining deficit for admin approval.',
            },
            {
              step: '04',
              title: 'Atomic Claim & QR Proof',
              desc: 'Volunteers claim tasks without double-booking, scan QR checkpoints, and shelters confirm final receipt.',
            },
          ].map((item) => (
            <Card key={item.step} className="relative flex flex-col justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-arctic-600 dark:text-arctic-400">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-navy-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.desc}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section
        id="centres"
        className="border-y border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-navy-900/50"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-navy-900 dark:text-white">
                  Donation Collection Centres
                </h2>
                <Badge variant="info">{metrics.centres.length} Active Hubs</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Verified drop-off hubs accepting winter relief supplies.
              </p>
              <div className="mt-5 space-y-3">
                {metrics.centres.length === 0 ? (
                  <Card padding="sm">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No approved collection centres registered yet.{' '}
                      <Link
                        to="/register?role=CENTRE_STAFF"
                        className="font-semibold text-arctic-600 hover:underline dark:text-arctic-400"
                      >
                        Register the first donation centre →
                      </Link>
                    </p>
                  </Card>
                ) : (
                  metrics.centres.map((c) => (
                    <Card key={c.id} padding="sm" className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-navy-900 dark:text-white">
                          {c.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <MapPin className="h-3.5 w-3.5 text-arctic-600" />
                          {c.address}
                        </p>
                      </div>
                      <Badge variant="success">Approved</Badge>
                    </Card>
                  ))
                )}
              </div>
            </div>

            <div id="shelters">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-navy-900 dark:text-white">
                  Participating Shelters & NGOs
                </h2>
                <Badge variant="teal">{metrics.shelters.length} Verified Partners</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Protected refuge addresses remain masked on public pages for resident safety.
              </p>
              <div className="mt-5 space-y-3">
                {metrics.shelters.length === 0 ? (
                  <Card padding="sm">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No verified shelters registered yet.{' '}
                      <Link
                        to="/register?role=SHELTER_COORDINATOR"
                        className="font-semibold text-arctic-600 hover:underline dark:text-arctic-400"
                      >
                        Register a shelter or NGO →
                      </Link>
                    </p>
                  </Card>
                ) : (
                  metrics.shelters.map((s) => (
                    <Card key={s.id} padding="sm" className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-navy-900 dark:text-white">
                          {s.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Service Zone: {s.publicAreaLabel} • {s.city}
                        </p>
                      </div>
                      {s.isPrivateAddress ? (
                        <Badge variant="warning">Protected Location</Badge>
                      ) : (
                        <Badge variant="success">Verified</Badge>
                      )}
                    </Card>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="intelligence" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Badge variant="info">Flagship Innovation</Badge>
            <h2 className="mt-3 text-2xl font-bold text-navy-900 dark:text-white">
              Winter Relief Intelligence
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Identify which shelters face critical shortages before cold-weather deadlines hit.
              Our transparent scoring engine weighs unfulfilled demand, shelter stock deficit,
              urgency, and days remaining—and clearly labels weather integration status without
              fabricating forecasts.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {[
                'Explainable Critical / High / Normal Winter Risk Scores per shelter',
                'Direct factor breakdown showing why each location is prioritized',
                'Smart volunteer recommendations balancing distance & active workload',
                'Optional AI donation quality assistant with mandatory human confirmation',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-arctic-600 dark:text-arctic-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-navy-900 dark:text-white">
                    Open Volunteer Delivery Runs
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sign in as a volunteer to claim an available dispatch atomically
                  </p>
                </div>
                <Users className="h-5 w-5 text-arctic-600" />
              </div>

              <div className="mt-4 space-y-3">
                {metrics.availableTasks.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No open delivery tasks at this moment. Tasks appear automatically once an
                    administrator approves a supply-demand allocation.
                  </p>
                ) : (
                  metrics.availableTasks.slice(0, 3).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                    >
                      <div>
                        <p className="text-sm font-medium text-navy-900 dark:text-white">
                          {t.quantity} {ITEM_CATEGORY_LABELS[t.itemType]} • {t.pickupArea} →{' '}
                          {t.destinationArea}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t.taskCode} • Est. {t.distanceKm} km
                        </p>
                      </div>
                      <Badge variant={t.urgency === 'CRITICAL' ? 'danger' : 'warning'}>
                        {t.urgency}
                      </Badge>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-5 flex justify-end">
                <Link to="/register?role=VOLUNTEER">
                  <Button variant="primary" size="sm">
                    Become a Volunteer Courier →
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-10 dark:border-slate-800 dark:bg-navy-950">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <BrandLogo />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Every Donation. Every Delivery. Every Life Matters.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setInfoModal('about')}
              className="hover:text-navy-900 dark:hover:text-white"
            >
              About Blanket Run
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="hover:text-navy-900 dark:hover:text-white"
            >
              Privacy & Shelter Safety
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('contact')}
              className="hover:text-navy-900 dark:hover:text-white"
            >
              Contact Operations
            </button>
            <Link to="/login" className="text-arctic-600 hover:underline dark:text-arctic-400">
              Portal Sign In
            </Link>
          </div>
        </div>
      </footer>

      <Modal
        open={infoModal !== null}
        onClose={() => setInfoModal(null)}
        title={
          infoModal === 'about'
            ? 'About Blanket Run'
            : infoModal === 'privacy'
              ? 'Privacy & Shelter Location Protection'
              : 'Contact Relief Operations'
        }
      >
        {infoModal === 'about' && (
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Blanket Run is an AWS-architected winter-relief logistics platform connecting
            donation collection centres, shelters/NGOs, and verified volunteers with
            transactional inventory integrity and end-to-end QR traceability.
          </p>
        )}
        {infoModal === 'privacy' && (
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Personal volunteer contact numbers and protected shelter street addresses are
            restricted from unauthorized views. Amazon Cognito authentication and backend
            RBAC ensure only authorized roles access sensitive operational records.
          </p>
        )}
        {infoModal === 'contact' && (
          <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p>Configure your organization contact details in your deployment environment.</p>
            <p>Supported AWS Stack: Amplify • Cognito • API Gateway / ECS Fargate • Lambda • DynamoDB / RDS PostgreSQL • S3 • SQS / SNS</p>
          </div>
        )}
      </Modal>
    </div>
  );
};

