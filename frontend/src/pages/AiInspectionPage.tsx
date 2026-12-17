import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ScanSearch, Upload } from 'lucide-react';
import { env, isAiInspectionConfigured } from '../config/env';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { Donation, ItemCondition } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { ITEM_CATEGORY_LABELS } from '../utils/formatters';

export const AiInspectionPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

  const scopedDonations = React.useMemo(() => {
    if (user?.role === 'CENTRE_STAFF' && user.organisationId) {
      return state.donations.filter((d) => d.centreId === user.organisationId);
    }
    return state.donations;
  }, [state.donations, user]);

  const [selectedId, setSelectedId] = useState(scopedDonations[0]?.id || '');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [outcome, setOutcome] =
    useState<NonNullable<Donation['inspectionOutcome']>>('POTENTIALLY_USABLE');
  const [confirmedCondition, setConfirmedCondition] = useState<ItemCondition>('GOOD');
  const [aiResponse, setAiResponse] = useState<{
    suggestion: string;
    confidence?: number;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const selectedDonation = scopedDonations.find((d) => d.id === selectedId);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);

    if (isAiInspectionConfigured) {
      setAnalyzing(true);
      try {
        const form = new FormData();
        form.append('image', file);
        const res = await fetch(env.aiInspectionApiUrl, { method: 'POST', body: form });
        const data = await res.json();
        setAiResponse({
          suggestion: data.suggestion || 'MANUAL_INSPECTION_REQUIRED',
          confidence: typeof data.confidence === 'number' ? data.confidence : undefined,
        });
      } catch {
        notify({
          variant: 'error',
          title: 'AI inspection service unreachable',
          description: 'Falling back to manual staff inspection.',
        });
      } finally {
        setAnalyzing(false);
      }
    } else {
      setAiResponse(null);
    }
  };

  const handleConfirmInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedDonation) return;
    try {
      await apiService.updateDonation(user, selectedDonation.id, {
        condition: confirmedCondition,
        inspectionOutcome: outcome,
      });
      await refreshState();
      notify({
        variant: 'success',
        title: `Manual inspection saved for ${selectedDonation.batchCode}`,
        description: `Outcome: ${outcome.replace(/_/g, ' ')} • Condition: ${confirmedCondition}`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to save inspection',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Donation Quality Inspection Assistant
          </h1>
          <Badge variant={isAiInspectionConfigured ? 'teal' : 'warning'}>
            {isAiInspectionConfigured ? 'AI Service Connected' : 'Manual Inspection Mode'}
          </Badge>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Upload donation photographs for optional AI triage and mandatory staff condition sign-off.
        </p>
      </div>

      {/* Honest AI Configuration Notice */}
      {!isAiInspectionConfigured && (
        <Card
          padding="sm"
          className="border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30"
        >
          <div className="flex items-start gap-2.5 text-xs">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold text-navy-900 dark:text-white">
                Manual Inspection Workflow Active (No AI Endpoint Configured)
              </p>
              <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                <code>VITE_AI_INSPECTION_API_URL</code> is not configured. To avoid misleading
                predictions, no synthetic AI scores are generated—collection centre staff perform
                manual visual inspection and confirm batch condition below.
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="Upload Batch Photo & Inspect"
            subtitle="Staff must always confirm final usability and condition"
            action={<ScanSearch className="h-5 w-5 text-arctic-600" />}
          />

          <form onSubmit={handleConfirmInspection} className="space-y-4">
            <div>
              <label className="block text-xs font-medium">Target Donation Batch</label>
              <select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  const found = state.donations.find((d) => d.id === e.target.value);
                  if (found) {
                    setConfirmedCondition(found.condition);
                    if (found.inspectionOutcome) setOutcome(found.inspectionOutcome);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              >
                {scopedDonations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.batchCode} — {ITEM_CATEGORY_LABELS[d.itemType]} ({d.condition})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium">Upload Donation Photograph</label>
              <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-950">
                <Upload className="h-4 w-4" />
                <span>{analyzing ? 'Analyzing with configured AI service...' : 'Choose donation photo'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
              </label>
              {imagePreview && (
                <img
                  src={imagePreview}
                  alt="Uploaded donation sample"
                  className="mt-3 max-h-48 w-auto rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                />
              )}
            </div>

            {aiResponse && (
              <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs dark:border-teal-800 dark:bg-teal-950/40">
                <p className="font-semibold">AI Suggestion: {aiResponse.suggestion}</p>
                {aiResponse.confidence !== undefined && (
                  <p>Confidence Score: {Math.round(aiResponse.confidence * 100)}%</p>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium">Inspection Classification *</label>
                <select
                  value={outcome}
                  onChange={(e) =>
                    setOutcome(e.target.value as NonNullable<Donation['inspectionOutcome']>)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="POTENTIALLY_USABLE">Potentially Usable</option>
                  <option value="POSSIBLE_DAMAGE">Possible Damage</option>
                  <option value="MANUAL_INSPECTION_REQUIRED">Needs Manual Inspection</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium">Staff Confirmed Condition *</label>
                <select
                  value={confirmedCondition}
                  onChange={(e) => setConfirmedCondition(e.target.value as ItemCondition)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="NEW">New</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair</option>
                  <option value="DAMAGED">Damaged (Exclude from Matching)</option>
                </select>
              </div>
            </div>

            <Button
              type="submit"
              variant="teal"
              className="w-full"
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Confirm Staff Inspection Sign-Off
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title="Inspection Registry"
            subtitle="Recent batch inspection outcomes verified by staff"
          />
          <div className="space-y-2.5">
            {scopedDonations.slice(0, 8).map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800"
              >
                <div>
                  <p className="font-mono font-semibold text-navy-900 dark:text-white">
                    {d.batchCode} • {ITEM_CATEGORY_LABELS[d.itemType]}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Verified by: {d.inspectionVerifiedBy || 'Pending Sign-off'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      d.inspectionOutcome === 'POTENTIALLY_USABLE'
                        ? 'success'
                        : d.inspectionOutcome === 'POSSIBLE_DAMAGE'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {(d.inspectionOutcome || 'MANUAL_INSPECTION_REQUIRED').replace(/_/g, ' ')}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

