"use client";

import React, { useEffect, useRef, useState } from "react";
import { Save, RotateCcw, Trash2, Download, Check } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Button,
  controlCheckboxClass,
  controlInputClass,
  controlSelectClass,
} from "@/components/ui/Button";
import { useHexaShield } from "@/lib/hexashield-context";

export default function SettingsPage() {
  const {
    user,
    hydrated,
    preferences,
    scans,
    updateProfile,
    updatePreferences,
    resetDemoBaseline,
    clearCustomScans,
  } = useHexaShield();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState(user.role);
  const [organization, setOrganization] = useState(user.organization);
  const [savedNotice, setSavedNotice] = useState(false);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    setName(user.name);
    setEmail(user.email);
    setRole(user.role);
    setOrganization(user.organization);
  }, [hydrated, user.name, user.email, user.role, user.organization]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, email, role, organization });
    setSavedNotice(true);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleExportAllJson = () => {
    const blob = new Blob([JSON.stringify(scans, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hexashield-history-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Workspace settings"
      subtitle="Configure analyst profile, scanner defaults, motion, and report retention"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Settings */}
        <form onSubmit={handleSaveProfile} className="lg:col-span-6 hex-card rounded-lg p-6 space-y-5">
          <div className="border-b border-[#29323A] pb-3">
            <h2 className="text-base font-medium text-[#F1F4F6]">Analyst profile</h2>
            <p className="text-xs text-[#68747E]">
              Operator metadata associated with local scans and reports
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <label htmlFor="profile-name" className="block text-xs text-[#9AA5AE] mb-1.5">
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={controlInputClass}
              />
            </div>
            <div>
              <label htmlFor="profile-email" className="block text-xs text-[#9AA5AE] mb-1.5">
                Work email
              </label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={controlInputClass}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="profile-role" className="block text-xs text-[#9AA5AE] mb-1.5">
                  Role
                </label>
                <input
                  id="profile-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className={controlInputClass}
                />
              </div>
              <div>
                <label htmlFor="profile-org" className="block text-xs text-[#9AA5AE] mb-1.5">
                  Organization
                </label>
                <input
                  id="profile-org"
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className={controlInputClass}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button type="submit" variant="primary" size="sm">
              <Save className="w-4 h-4" strokeWidth={1.5} />
              Save profile
            </Button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#43BE91]">
                <Check className="w-4 h-4" strokeWidth={1.5} /> Saved
              </span>
            )}
          </div>
        </form>

        {/* Scan & Account Preferences */}
        <div className="lg:col-span-6 space-y-6">
          <div className="hex-card rounded-lg p-6 space-y-4">
            <div className="border-b border-[#29323A] pb-3">
              <h2 className="text-base font-medium text-[#F1F4F6]">
                Scan and display preferences
              </h2>
              <p className="text-xs text-[#68747E]">
                Configure default inspection checks and reduced motion
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-4 p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A]">
                <div>
                  <label htmlFor="pref-default-mode" className="font-medium text-[#F1F4F6] block">
                    Default scan mode
                  </label>
                  <div className="text-xs text-[#68747E]">Live passive checks vs demo simulation</div>
                </div>
                <select
                  id="pref-default-mode"
                  value={preferences.defaultMode}
                  onChange={(e) =>
                    updatePreferences({
                      defaultMode: e.target.value === "simulated" ? "simulated" : "live",
                    })
                  }
                  className={controlSelectClass}
                >
                  <option value="live">Live check</option>
                  <option value="simulated">Simulated demo</option>
                </select>
              </div>

              {[
                {
                  key: "includeDnsChecks" as const,
                  title: "Include DNS and SPF/DMARC audit",
                  desc: "Query A, AAAA, MX, NS, and TXT anti-spoofing records",
                },
                {
                  key: "includeCookieAudit" as const,
                  title: "Include cookie flag inspection",
                  desc: "Inspect Set-Cookie Secure, HttpOnly, and SameSite flags",
                },
                {
                  key: "autoSaveHistory" as const,
                  title: "Auto-save scans to history",
                  desc: "Persist completed scans in local browser storage",
                },
                {
                  key: "reducedMotionOverride" as const,
                  title: "Reduced motion mode",
                  desc: "Minimize counter and interface motion transitions",
                },
              ].map((pref) => (
                <label
                  key={pref.key}
                  className="flex items-center justify-between gap-4 p-3 rounded-[6px] bg-[#0D1115] border border-[#29323A] hover:border-[#444444] transition-colors cursor-pointer"
                >
                  <div>
                    <div className="font-medium text-[#F1F4F6]">{pref.title}</div>
                    <div className="text-xs text-[#68747E]">{pref.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences[pref.key]}
                    onChange={(e) => updatePreferences({ [pref.key]: e.target.checked })}
                    className={controlCheckboxClass}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Report Management */}
          <div className="hex-card rounded-lg p-6 space-y-4">
            <div className="border-b border-[#29323A] pb-3">
              <h2 className="text-base font-medium text-[#F1F4F6]">Report retention</h2>
              <p className="text-xs text-[#68747E] tabular-nums">
                Storing {scans.length} scan {scans.length === 1 ? "report" : "reports"} in browser storage
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" size="sm" onClick={handleExportAllJson}>
                <Download className="w-4 h-4 text-[#9AA5AE]" strokeWidth={1.5} />
                Export JSON
              </Button>
              <Button variant="outlined" size="sm" onClick={resetDemoBaseline}>
                <RotateCcw className="w-4 h-4 text-[#E9AE55]" strokeWidth={1.5} />
                Restore sample reports
              </Button>
              <Button variant="dangerOutlined" size="sm" onClick={clearCustomScans}>
                <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                Clear custom scans
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
