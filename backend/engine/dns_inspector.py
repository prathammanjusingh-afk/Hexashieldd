import re
from typing import List, Dict, Tuple, Optional

import dns.resolver

from models.schemas import DNSRecordSummary, Finding, Severity, Category


def _resolve(resolver: dns.resolver.Resolver, hostname: str, qtype: str):
    """Resolve a record type.

    Returns (records, status) where status is:
      - "ok"     : query succeeded (records may still be empty)
      - "nodata" : name exists / query answered but no records of this type
      - "error"  : lookup failed (timeout, no nameservers, resolver error)
    """
    try:
        return list(resolver.resolve(hostname, qtype)), "ok"
    except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
        return [], "nodata"
    except Exception:
        return [], "error"


def _txt_strings(records) -> List[str]:
    return ["".join(t.decode() for t in rdata.strings) for rdata in records]


def inspect_dns(hostname: str) -> DNSRecordSummary:
    resolver = dns.resolver.Resolver()
    resolver.timeout = 2
    resolver.lifetime = 2

    summary = DNSRecordSummary()
    status: Dict[str, str] = {}

    a_recs, status["a"] = _resolve(resolver, hostname, "A")
    summary.a = [str(r) for r in a_recs]

    aaaa_recs, status["aaaa"] = _resolve(resolver, hostname, "AAAA")
    summary.aaaa = [str(r) for r in aaaa_recs]

    ns_recs, status["ns"] = _resolve(resolver, hostname, "NS")
    summary.ns = [str(r) for r in ns_recs]

    mx_recs, status["mx"] = _resolve(resolver, hostname, "MX")
    summary.mx = [{"exchange": str(m.exchange), "priority": m.preference} for m in mx_recs]

    txt_recs, status["txt"] = _resolve(resolver, hostname, "TXT")
    summary.txt = _txt_strings(txt_recs)
    summary.spf_present = any("v=spf1" in t.lower() for t in summary.txt)

    dmarc_recs, status["dmarc"] = _resolve(resolver, f"_dmarc.{hostname}", "TXT")
    summary.dmarc_records = _txt_strings(dmarc_recs)
    summary.dmarc_present = any("v=dmarc1" in t.lower() for t in summary.dmarc_records)

    caa_recs, status["caa"] = _resolve(resolver, hostname, "CAA")
    summary.caa_present = len(caa_recs) > 0

    summary.lookup_status = status
    return summary


def _lookup_ok(dns_info: DNSRecordSummary, key: str) -> bool:
    """True when the lookup completed (ok or confirmed-empty); False on error."""
    return dns_info.lookup_status.get(key) in ("ok", "nodata")


def analyze_dns_security(hostname: str, dns_info: DNSRecordSummary) -> Tuple[List[Finding], List[Optional[bool]]]:
    """Evaluate DNS posture into findings and per-check outcomes.

    Returns (findings, outcomes):
      - findings : one Finding per failed check (none for passed/skipped)
      - outcomes : list aligned with executed checks; True=pass, False=fail,
                   None=skipped (lookup unavailable). Skipped checks are
                   excluded from scoring tallies by the caller.
    """
    findings: List[Finding] = []
    outcomes: List[Optional[bool]] = []
    sends_mail = bool(dns_info.mx)

    def fail(check_id: str, severity: Severity, title: str, description: str,
             impact: str, remediation: str, evidence: str, snippet: Optional[str] = None):
        outcomes.append(False)
        findings.append(Finding(
            id=check_id, category=Category.DNS, severity=severity, title=title,
            description=description, impact=impact, remediation=remediation,
            remediation_snippet=snippet, evidence=evidence,
            references=["RFC 7208", "RFC 7489", "RFC 8659"],
        ))

    # --- SPF ---
    if _lookup_ok(dns_info, "txt"):
        spf_records = [t for t in dns_info.txt if "v=spf1" in t.lower()]
        if not spf_records:
            fail("dns-spf-missing",
                 Severity.MEDIUM if sends_mail else Severity.LOW,
                 "No SPF Record Published",
                 f"No v=spf1 TXT record found on {hostname}.",
                 "If this domain sends email, spoofed messages are easier to deliver.",
                 "Publish an SPF TXT record listing authorized mail servers (or 'v=spf1 -all' if unused).",
                 f"TXT lookup on {hostname} returned no v=spf1 record",
                 f'{hostname}. IN TXT "v=spf1 -all"')
        elif len(spf_records) > 1:
            fail("dns-spf-multiple", Severity.MEDIUM,
                 "Multiple SPF Records Detected",
                 f"{len(spf_records)} SPF records found; RFC 7208 permits only one — receivers may return PermError.",
                 "Legitimate mail may be rejected or spoofing checks bypassed.",
                 "Merge mechanisms into a single SPF record.",
                 f"{len(spf_records)} v=spf1 records on {hostname}")
        else:
            outcomes.append(True)  # SPF present
            rec = spf_records[0].lower()
            if "+all" in rec or re.search(r"(^|\s)all(\s|$)", rec):
                fail("dns-spf-all", Severity.HIGH,
                     "SPF Record Allows Any Sender (+all)",
                     "The SPF record ends with '+all', authorizing every host on the internet to send as this domain.",
                     "Domain can be spoofed for phishing with full SPF alignment.",
                     "Replace '+all' with '-all' (hard fail) or '~all' (soft fail) and list real senders via include:/ip4:.",
                     f"SPF record on {hostname}: {spf_records[0][:120]}",
                     f'{hostname}. IN TXT "v=spf1 include:_spf.example.com -all"')
            elif "?all" in rec:
                fail("dns-spf-neutral", Severity.MEDIUM,
                     "SPF Record Uses Neutral Mechanism (?all)",
                     "The SPF record ends with '?all', which expresses no opinion on unauthorized senders.",
                     "Receiving servers gain no enforcement signal against spoofed mail.",
                     "Tighten to '-all' once legitimate senders are confirmed.",
                     f"SPF record on {hostname}: {spf_records[0][:120]}")
            elif "~all" in rec or "-all" in rec:
                outcomes.append(True)
            else:
                fail("dns-spf-noall", Severity.MEDIUM,
                     "SPF Record Lacks an 'all' Mechanism",
                     "The SPF record has no all/+all/?all/~all/-all terminator; per RFC 7208 this defaults to '+all'.",
                     "Effectively permits any sender — same risk as '+all'.",
                     "Append an explicit '-all' or '~all' mechanism.",
                     f"SPF record on {hostname}: {spf_records[0][:120]}")
    else:
        outcomes.append(None)  # TXT lookup unavailable

    # --- DMARC ---
    if _lookup_ok(dns_info, "dmarc"):
        dmarc_records = [r for r in dns_info.dmarc_records if "v=dmarc1" in r.lower()]
        if not dmarc_records:
            fail("dns-dmarc-missing",
                 Severity.MEDIUM if sends_mail else Severity.LOW,
                 "No DMARC Record Published",
                 f"No v=DMARC1 TXT record found at _dmarc.{hostname}.",
                 "No policy or reporting exists to detect or reject spoofed mail.",
                 "Publish a _dmarc TXT record, e.g. 'v=DMARC1; p=reject; rua=mailto:dmarc@" + hostname + "'.",
                 f"_dmarc.{hostname} TXT lookup returned no v=DMARC1 record",
                 f'_dmarc.{hostname}. IN TXT "v=DMARC1; p=reject; rua=mailto:dmarc@{hostname}"')
        else:
            outcomes.append(True)  # DMARC present
            rec = dmarc_records[0]
            m = re.search(r"(?:^|;)\s*p\s*=\s*([a-zA-Z]+)", rec, re.IGNORECASE)
            policy = m.group(1).lower() if m else None
            if policy == "reject":
                outcomes.append(True)
            elif policy == "quarantine":
                fail("dns-dmarc-quarantine", Severity.LOW,
                     "DMARC Policy Is p=quarantine (Not p=reject)",
                     "DMARC enforces only quarantine; spoofed mail is tagged but may still be delivered.",
                     "Spoofed messages can still reach inboxes in some receivers.",
                     "Move to p=reject once reporting confirms legitimate sources.",
                     f"_dmarc.{hostname}: {rec[:120]}")
            elif policy == "none":
                fail("dns-dmarc-none", Severity.MEDIUM,
                     "DMARC Policy Is p=none (Monitoring Only)",
                     "DMARC collects reports but takes no enforcement action on spoofed mail.",
                     "No protection against domain impersonation.",
                     "Advance policy to p=quarantine then p=reject.",
                     f"_dmarc.{hostname}: {rec[:120]}")
            else:
                fail("dns-dmarc-invalid", Severity.MEDIUM,
                     "DMARC Record Missing Valid Policy Tag",
                     "A v=DMARC1 record exists but no valid p= tag was found.",
                     "Receivers cannot determine the enforcement policy.",
                     "Ensure the record contains 'p=none|quarantine|reject'.",
                     f"_dmarc.{hostname}: {rec[:120]}")

            if "rua=" in rec.lower():
                outcomes.append(True)
            else:
                outcomes.append(False)
                findings.append(Finding(
                    id="dns-dmarc-noreport", category=Category.DNS, severity=Severity.LOW,
                    title="DMARC Has No Aggregate Reporting (rua)",
                    description="The DMARC record does not specify a rua= reporting URI.",
                    impact="No visibility into who is sending mail as this domain.",
                    remediation="Add rua=mailto:postmaster@" + hostname + " to the DMARC record.",
                    evidence=f"_dmarc.{hostname}: {rec[:120]}",
                    references=["RFC 7489"],
                ))
    else:
        outcomes.append(None)  # DMARC lookup unavailable
        outcomes.append(None)  # policy + reporting checks also unavailable

    # --- CAA ---
    if _lookup_ok(dns_info, "caa"):
        if dns_info.caa_present:
            outcomes.append(True)
        else:
            fail("dns-caa-missing", Severity.INFO,
                 "No CAA Record Declared",
                 f"No Certification Authority Authorization record on {hostname}.",
                 "Any public CA can issue certificates for this domain.",
                 "Publish a CAA record pinning your authorized CA(s).",
                 f"CAA lookup on {hostname} returned empty",
                 f'{hostname}. IN CAA 0 issue "letsencrypt.org"')
    else:
        outcomes.append(None)

    # --- Nameserver redundancy ---
    if _lookup_ok(dns_info, "ns"):
        n_ns = len(dns_info.ns)
        if n_ns >= 2:
            outcomes.append(True)
        elif n_ns == 1:
            fail("dns-ns-single", Severity.LOW,
                 "Single Nameserver — No Redundancy",
                 f"{hostname} delegates to only one nameserver.",
                 "NS outage or hijack takes the domain offline / enables takeover.",
                 "Configure at least two geographically diverse nameservers.",
                 f"NS lookup returned: {dns_info.ns}")
        else:
            fail("dns-ns-none", Severity.LOW,
                 "No Nameserver Records Returned",
                 f"NS lookup on {hostname} returned no records.",
                 "Cannot confirm proper DNS delegation.",
                 "Verify zone delegation at the registrar.",
                 f"NS lookup on {hostname} returned empty")
    else:
        outcomes.append(None)

    # --- Address records (A/AAAA) ---
    a_ok = _lookup_ok(dns_info, "a")
    aaaa_ok = _lookup_ok(dns_info, "aaaa")
    if dns_info.a or dns_info.aaaa:
        outcomes.append(True)
    elif a_ok and aaaa_ok:
        fail("dns-no-address", Severity.INFO,
             "No A or AAAA Address Records",
             f"{hostname} published no IPv4 or IPv6 address records.",
             "Domain cannot serve web traffic directly (may be intentional).",
             "Publish A/AAAA records if the domain should resolve to hosts.",
             f"A/AAAA lookups on {hostname} returned empty")
    else:
        outcomes.append(None)

    return findings, outcomes
