export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl: string;
  hostname: string;
  error?: string;
}

const PRIVATE_HOSTNAME_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /\.local$/i,
  /\.internal$/i,
];

export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function validateTargetUrl(raw: string): UrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: "",
      hostname: "",
      error: "Please enter a target domain or website URL (e.g., example.com).",
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: trimmed,
      hostname: "",
      error: "URL cannot contain spaces or whitespace.",
    };
  }

  const normalized = normalizeUrlInput(trimmed);

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        normalizedUrl: normalized,
        hostname: "",
        error: "Only HTTP and HTTPS protocols are permitted.",
      };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (!hostname || (!hostname.includes(".") && !hostname.endsWith(".demo"))) {
      return {
        valid: false,
        normalizedUrl: normalized,
        hostname: hostname || "",
        error: "Please enter a valid public domain name (e.g., example.com).",
      };
    }

    for (const pattern of PRIVATE_HOSTNAME_PATTERNS) {
      if (pattern.test(hostname)) {
        return {
          valid: false,
          normalizedUrl: normalized,
          hostname,
          error: `Security policy: scanning local, loopback, or internal hostnames (${hostname}) is restricted.`,
        };
      }
    }

    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      hostname,
    };
  } catch {
    return {
      valid: false,
      normalizedUrl: normalized,
      hostname: "",
      error: "Invalid URL syntax. Example: https://example.com",
    };
  }
}

export function scoreToGrade(score: number): string {
  if (score >= 93) return "A+";
  if (score >= 85) return "A";
  if (score >= 78) return "B+";
  if (score >= 70) return "B";
  if (score >= 62) return "C+";
  if (score >= 54) return "C";
  if (score >= 45) return "D";
  return "F";
}

export function scoreToRisk(score: number):
  | "Minimal Risk"
  | "Low Risk"
  | "Moderate Risk"
  | "High Risk"
  | "Critical Risk" {
  if (score >= 88) return "Minimal Risk";
  if (score >= 74) return "Low Risk";
  if (score >= 58) return "Moderate Risk";
  if (score >= 40) return "High Risk";
  return "Critical Risk";
}
