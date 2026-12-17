import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CloudOff, CloudSun, Snowflake } from 'lucide-react';
import { isWeatherConfigured } from '../config/env';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { computeWinterRiskAssessments } from '../services/algorithms';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';

export const WinterIntelligencePage: React.FC = () => {
  const { user } = useAuth();
  const { state } = usePlatform();

  const assessments = useMemo(() => {
    const all = computeWinterRiskAssessments(
      state.organisations,
      state.requests,
      isWeatherConfigured
    );
    if (user?.role === 'SHELTER_COORDINATOR' && user.organisationId) {
      return all.filter((a) => a.shelterId === user.organisationId);
    }
    return all;
  }, [state.organisations, state.requests, user]);

  const criticalCount = assessments.filter((a) => a.category === 'CRITICAL').length;
  const highCount = assessments.filter((a) => a.category === 'HIGH').length;
  const totalUnfulfilled = assessments.reduce((s, a) => s + a.unfulfilledDemand, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
              Winter Relief Intelligence
            </h1>
            <Badge variant="teal">Flagship Decision Engine</Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Explainable shelter risk scoring across unfulfilled demand, shelter stock deficit, request urgency, and remaining deadline window.
          </p>
        </div>
        {user?.role === 'ADMIN' && (
          <Link to="/matching">
            <Button variant="primary" size="sm">
              Resolve via Smart Matching →
            </Button>
          </Link>
        )}
      </div>

      {/* Weather Integration Honesty Banner */}
      <Card
        padding="sm"
        className={
          isWeatherConfigured
            ? 'border-teal-200 bg-teal-50/60 dark:border-teal-800 dark:bg-teal-950/30'
            : 'border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30'
        }
      >
        <div className="flex items-start gap-2.5 text-xs">
          {isWeatherConfigured ? (
            <CloudSun className="mt-0.5 h-4 w-4 shrink-0 text-arctic-600" />
          ) : (
            <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          )}
          <div>
            <p className="font-semibold text-navy-900 dark:text-white">
              {isWeatherConfigured
                ? 'Live Weather Provider Active'
                : 'Weather Data Integration Unavailable (Demand-Based Scoring Active)'}
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-300">
              {isWeatherConfigured
                ? 'Verified weather severity metrics are incorporated into regional scores.'
                : 'No external weather API key/endpoint is configured in VITE_WEATHER_API_URL. Blanket Run never fabricates temperatures—scores below reflect verified shelter demand, stock deficits, urgency, and deadlines only.'}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Critical Risk Shelters"
          value={criticalCount}
          detail="Score >= 70 (Immediate attention)"
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="rose"
        />
        <StatCard
          label="High Risk Shelters"
          value={highCount}
          detail="Score 45 – 69 (24h window)"
          icon={<Snowflake className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          label="Total Unfulfilled Units"
          value={totalUnfulfilled}
          detail="Across approved shelters"
          icon={<Snowflake className="h-5 w-5" />}
          accent="navy"
        />
      </div>

      {/* Shelter Risk Cards */}
      <div className="space-y-4">
        {assessments.length === 0 ? (
          <EmptyState
            icon={<Snowflake className="h-6 w-6" />}
            title="No approved shelters to assess yet"
            description="Once shelters are registered and approved, Winter Relief Intelligence scores their demand risk automatically."
          />
        ) : (
          assessments.map((item) => (
          <Card key={item.shelterId}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      item.category === 'CRITICAL'
                        ? 'danger'
                        : item.category === 'HIGH'
                          ? 'warning'
                          : 'success'
                    }
                  >
                    {item.category} RISK
                  </Badge>
                  <span className="font-mono text-xs font-bold text-navy-900 dark:text-white">
                    Risk Score: {item.riskScore}/100
                  </span>
                  <Badge variant="neutral">Weather: {item.weatherStatus}</Badge>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-navy-900 dark:text-white">
                  {item.shelterName}
                </h3>
                <p className="text-xs text-slate-500">
                  {item.areaLabel} • {item.city} • Highest Urgency: {item.highestUrgency}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {item.recommendedAction}
                </p>
                {user?.role === 'ADMIN' && item.unfulfilledDemand > 0 && (
                  <Link to="/matching" className="mt-2 inline-block">
                    <Button size="sm" variant="teal">
                      Match {item.unfulfilledDemand} Unfulfilled Units
                    </Button>
                  </Link>
                )}
              </div>
            </div>

            {/* Score Bar */}
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
              <div
                className={`h-full rounded-full transition-all ${
                  item.category === 'CRITICAL'
                    ? 'bg-rose-500'
                    : item.category === 'HIGH'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${item.riskScore}%` }}
              />
            </div>

            {/* Explainable Contributing Factors */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {item.contributingFactors.map((f) => (
                <div
                  key={f.label}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-navy-950/60"
                >
                  <div className="flex items-center justify-between font-semibold text-navy-900 dark:text-white">
                    <span>{f.label}</span>
                    <span className="font-mono text-arctic-600 dark:text-arctic-400">
                      +{f.points} pts
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {f.detail}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        ))
        )}
      </div>
    </div>
  );
};
