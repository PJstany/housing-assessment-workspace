"use client";

import { useState } from "react";
import { assessLocalConnection, needsWorkEvidence } from "@/lib/deciders/localConnection";
import { getActivePolicyConfig } from "@/lib/policy/policyConfig";

type AssessResult = {
  localConnection: "pass" | "fail" | "pending";
  route: "work" | "residence" | "family" | null;
  reasons: string[];
};

type Props = {
  baseline: Parameters<typeof assessLocalConnection>[0] & { reasons?: string[] };
  onResolved: (updated: AssessResult, applied: { hoursPerWeek?: number; workplaceLA?: string | null }) => void;
};

export default function PendingWorkNotice({ baseline, onResolved }: Props) {
  const policy = getActivePolicyConfig();
  const [hours, setHours] = useState<number | "">("");
  const [postcode, setPostcode] = useState("");
  const [la, setLa] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [recalcBusy, setRecalcBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const missing = needsWorkEvidence(baseline);
  const baseReasons: string[] = Array.isArray(baseline.reasons) ? baseline.reasons : [];
  const reasons = [
    ...baseReasons,
    ...(missing.missingHours ? [`Provide proof of working at least ${policy.employmentHoursRequired} hours/week.`] : []),
    ...(missing.missingWorkplace ? [`Provide employer postcode or confirmation workplace is in ${policy.councilName}.`] : []),
  ];

  const checkLA = async () => {
    setChecking(true);
    setMsg(null);
    try {
      const res = await fetch("/api/utils/postcode-la", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ postcode }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Lookup failed");
      setLa(data.canonicalLA || data.la || null);
      setMsg(
        data.canonicalLA
          ? `Workplace LA: ${data.canonicalLA} ✅`
          : `Workplace LA: ${data.la ?? "Unknown"}`
      );
    } catch {
      setMsg("Lookup error");
    } finally {
      setChecking(false);
    }
  };

  const rerun = async () => {
    setRecalcBusy(true);
    setMsg(null);
    try {
      const input = {
        ...baseline,
        employment: {
          ...(baseline?.employment ?? {}),
          status: "employed" as const,
          hoursPerWeek: typeof hours === "number" ? hours : undefined,
          location: la ?? (baseline?.employment?.location ?? undefined),
        },
        workConnection: { hasWork: true },
      };
      const next = assessLocalConnection(input) as AssessResult;
      if (next.localConnection === "pass" && next.route === "work") {
        onResolved(next, { hoursPerWeek: typeof hours === "number" ? hours : undefined, workplaceLA: la ?? null });
        setMsg("Local connection confirmed via work");
      } else {
        setMsg(next.reasons?.[0] || "Still pending or failed; please provide more evidence.");
      }
    } finally {
      setRecalcBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-yellow-300 bg-yellow-50 p-4 text-sm mb-4">
      <div className="font-medium text-yellow-900 mb-2">
        Local Connection: pending (work)
      </div>

      <ul className="list-disc ml-5 mb-3 text-yellow-900">
        {reasons.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
      </ul>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-yellow-900">Hours per week (≥16)</span>
          <input
            className="rounded-md border px-3 py-2"
            type="number"
            min="0"
            step="1"
            value={hours}
            onChange={(e) =>
              setHours(e.target.value === "" ? "" : Number(e.target.value))
            }
          />
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-xs text-yellow-900">
            Employer postcode (for workplace LA)
          </span>
          <div className="flex gap-2">
            <input
              className="rounded-md border px-3 py-2 flex-1"
              type="text"
              value={postcode}
              onChange={(e) => setPostcode(e.target.value)}
              placeholder="Enter postcode"
            />
            <button
              type="button"
              onClick={checkLA}
              disabled={!postcode || checking}
              className="rounded-md border px-3 py-2 bg-white"
            >
              {checking ? "Checking…" : "Check LA"}
            </button>
          </div>
          {la && <div className="text-xs text-yellow-900 mt-1">Detected LA: {la}</div>}
        </label>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={rerun}
          disabled={recalcBusy}
          className="rounded-md bg-yellow-600 text-white px-3 py-2"
        >
          Re-run assessment
        </button>
        {msg && <div className="text-xs text-yellow-900 self-center">{msg}</div>}
      </div>
    </div>
  );
}
