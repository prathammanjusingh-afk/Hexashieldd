"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { DEMO_SCANS } from "@/lib/demo-data";
import { ScanPreferences, ScanResult, UserProfile } from "@/types/security";

const STORAGE_SCANS_KEY = "hexshield_scans_v2";
const STORAGE_USER_KEY = "hexshield_user_v1";
const STORAGE_PREFS_KEY = "hexshield_prefs_v1";

const DEFAULT_USER: UserProfile = {
  name: "Guest Analyst",
  email: "analyst@hexashield.local",
  role: "Security Engineer",
  organization: "HexaShield Workspace",
  isAuthenticated: false,
  isDemoSession: false,
};

const DEFAULT_PREFS: ScanPreferences = {
  defaultMode: "live",
  includeDnsChecks: true,
  includeCookieAudit: true,
  autoSaveHistory: true,
  reducedMotionOverride: false,
  compactTelemetry: false,
  timeoutMs: 8000,
};

interface HexaShieldContextValue {
  scans: ScanResult[];
  hydrated: boolean;
  user: UserProfile;
  preferences: ScanPreferences;
  addScan: (scan: ScanResult) => void;
  deleteScan: (scanId: string) => void;
  getScanById: (scanId: string) => ScanResult | undefined;
  resetDemoBaseline: () => void;
  clearCustomScans: () => void;
  loginDemo: () => void;
  loginWithCredentials: (name: string, email: string, organization?: string) => void;
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  updatePreferences: (updates: Partial<ScanPreferences>) => void;
}

const HexaShieldContext = createContext<HexaShieldContextValue | null>(null);

export function HexaShieldProvider({ children }: { children: React.ReactNode }) {
  const [scans, setScans] = useState<ScanResult[]>(DEMO_SCANS);
  const [user, setUser] = useState<UserProfile>(DEFAULT_USER);
  const [preferences, setPreferences] = useState<ScanPreferences>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedScans = localStorage.getItem(STORAGE_SCANS_KEY);
      if (savedScans) {
        const parsed = JSON.parse(savedScans) as ScanResult[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setScans(parsed);
        }
      }
      const savedUser = localStorage.getItem(STORAGE_USER_KEY);
      if (savedUser) {
        setUser(JSON.parse(savedUser) as UserProfile);
      }
      const savedPrefs = localStorage.getItem(STORAGE_PREFS_KEY);
      if (savedPrefs) {
        setPreferences({ ...DEFAULT_PREFS, ...(JSON.parse(savedPrefs) as Partial<ScanPreferences>) });
      }
    } catch {
      // Ignore storage parse failures
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_SCANS_KEY, JSON.stringify(scans));
    } catch {
      // Ignore quota errors
    }
  }, [scans, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    } catch {
      // Ignore
    }
  }, [user, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore
    }
  }, [preferences, hydrated]);

  const addScan = (scan: ScanResult) => {
    setScans((prev) => [scan, ...prev.filter((item) => item.scan_id !== scan.scan_id)]);
  };

  const deleteScan = (scanId: string) => {
    setScans((prev) => prev.filter((item) => item.scan_id !== scanId));
  };

  const getScanById = (scanId: string) => scans.find((s) => s.scan_id === scanId);

  const resetDemoBaseline = () => {
    setScans(DEMO_SCANS);
  };

  const clearCustomScans = () => {
    const demoIds = new Set(DEMO_SCANS.map((s) => s.scan_id));
    setScans((prev) => prev.filter((s) => demoIds.has(s.scan_id)));
  };

  const loginDemo = () => {
    setUser({
      name: "Aria Vance",
      email: "aria.vance@hexshield.sec",
      role: "Lead Security Architect",
      organization: "HexaShield Demo SOC",
      isAuthenticated: true,
      isDemoSession: true,
    });
  };

  const loginWithCredentials = (name: string, email: string, organization = "Security Operations") => {
    setUser({
      name: name.trim() || email.split("@")[0] || "Security Analyst",
      email: email.trim(),
      role: "Security Analyst",
      organization,
      isAuthenticated: true,
      isDemoSession: false,
    });
  };

  const logout = () => {
    setUser(DEFAULT_USER);
  };

  const updateProfile = (updates: Partial<UserProfile>) => {
    setUser((prev) => ({ ...prev, ...updates }));
  };

  const updatePreferences = (updates: Partial<ScanPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...updates }));
  };

  return (
    <HexaShieldContext.Provider
      value={{
        scans,
        hydrated,
        user,
        preferences,
        addScan,
        deleteScan,
        getScanById,
        resetDemoBaseline,
        clearCustomScans,
        loginDemo,
        loginWithCredentials,
        logout,
        updateProfile,
        updatePreferences,
      }}
    >
      {children}
    </HexaShieldContext.Provider>
  );
}

export function useHexaShield() {
  const ctx = useContext(HexaShieldContext);
  if (!ctx) {
    throw new Error("useHexaShield must be used inside HexaShieldProvider");
  }
  return ctx;
}
