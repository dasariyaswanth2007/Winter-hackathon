import React from 'react';
import { Cloud, Moon, Sun, Trash2 } from 'lucide-react';
import { env, isAiInspectionConfigured, isCognitoConfigured, isWeatherConfigured } from '../config/env';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { useTheme } from '../contexts/ThemeContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { clearLocalData } = usePlatform();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
          Platform Settings & AWS Integration
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Inspect environment bindings configured via Vite environment variables (.env).
        </p>
      </div>

      <Card>
        <CardHeader title="Appearance" subtitle="Switch between winter light and deep navy dark mode" />
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-navy-900 dark:text-white">
              Current Theme: {theme === 'dark' ? 'Winter Night (Dark)' : 'Frost Day (Light)'}
            </p>
            <p className="text-xs text-slate-500">Saved locally in browser preferences</p>
          </div>
          <Button
            variant="outline"
            leftIcon={theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            onClick={toggleTheme}
          >
            Toggle Theme
          </Button>
        </div>
      </Card>

      {user?.role === 'ADMIN' && (
        <>
          <Card>
            <CardHeader
              title="AWS & Backend Integration Status"
              subtitle="Configured via VITE_* environment variables"
              action={<Cloud className="h-5 w-5 text-arctic-600" />}
            />
            <div className="space-y-3 text-xs">
              {[
                {
                  label: 'API Service Mode',
                  value: env.apiMode === 'local' ? 'Local Browser Persistence (VITE_API_MODE=local)' : env.apiBaseUrl,
                  ok: env.apiMode === 'api',
                  badge: env.apiMode === 'api' ? 'REST API' : 'Local Store',
                },
                {
                  label: 'Authentication Provider',
                  value: isCognitoConfigured ? `Amazon Cognito (${env.cognitoUserPoolId})` : 'Local Auth Mode',
                  ok: isCognitoConfigured,
                  badge: isCognitoConfigured ? 'Cognito' : 'Local Auth',
                },
                {
                  label: 'Weather Data Provider',
                  value: isWeatherConfigured ? env.weatherApiUrl : 'Not configured (demand-only risk scoring)',
                  ok: isWeatherConfigured,
                  badge: isWeatherConfigured ? 'Configured' : 'Unavailable',
                },
                {
                  label: 'AI Image Inspection Service',
                  value: isAiInspectionConfigured ? env.aiInspectionApiUrl : 'Not configured (manual workflow active)',
                  ok: isAiInspectionConfigured,
                  badge: isAiInspectionConfigured ? 'Configured' : 'Manual Mode',
                },
                {
                  label: 'Amazon S3 Presigned Media Storage',
                  value: env.s3BucketUrl || 'Not configured (local preview fallback)',
                  ok: Boolean(env.s3BucketUrl),
                  badge: env.s3BucketUrl ? 'Configured' : 'Unconfigured',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold text-navy-900 dark:text-white">{row.label}</p>
                    <p className="font-mono text-[11px] text-slate-500">{row.value}</p>
                  </div>
                  <Badge variant={row.ok ? 'success' : 'warning'}>{row.badge}</Badge>
                </div>
              ))}
            </div>
          </Card>

          {env.apiMode === 'local' && (
            <Card>
              <CardHeader
                title="Local Browser Store"
                subtitle="Clear all locally stored organisations, batches, requests, and tasks"
              />
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="h-4 w-4" />}
                onClick={clearLocalData}
              >
                Clear Local Workspace Data
              </Button>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

