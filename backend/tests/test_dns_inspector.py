"""Unit tests for analyze_dns_security — mocked DNSRecordSummary inputs."""
from engine.dns_inspector import analyze_dns_security
from models.schemas import DNSRecordSummary, Severity, Category


def _dns(**overrides):
    """Build a DNSRecordSummary with all lookups 'ok' unless overridden."""
    base = dict(
        a=["93.184.216.34"],
        aaaa=[],
        mx=[{"exchange": "mail.example.com", "priority": 10}],
        txt=["v=spf1 include:_spf.example.com -all"],
        ns=["ns1.example.com", "ns2.example.com"],
        spf_present=True,
        dmarc_present=True,
        caa_present=True,
        dmarc_records=["v=DMARC1; p=reject; rua=mailto:dmarc@example.com"],
        lookup_status={"a": "ok", "aaaa": "nodata", "mx": "ok", "txt": "ok",
                       "ns": "ok", "dmarc": "ok", "caa": "ok"},
    )
    base.update(overrides)
    return DNSRecordSummary(**base)


def _outcomes_executed(outcomes):
    return [o for o in outcomes if o is not None]


def test_fully_configured_domain_passes():
    findings, outcomes = analyze_dns_security("example.com", _dns())
    assert findings == []
    executed = _outcomes_executed(outcomes)
    assert executed and all(o is True for o in executed)


def test_missing_spf_and_dmarc():
    d = _dns(txt=["google-site-verification=abc"], spf_present=False,
             dmarc_present=False, dmarc_records=[])
    findings, outcomes = analyze_dns_security("example.com", d)
    ids = {f.id for f in findings}
    assert "dns-spf-missing" in ids
    assert "dns-dmarc-missing" in ids
    # MX present -> MEDIUM severity for both
    assert all(f.severity == Severity.MEDIUM for f in findings if f.id in ids)


def test_spf_plus_all_is_high():
    d = _dns(txt=["v=spf1 +all"], spf_present=True)
    findings, _ = analyze_dns_security("example.com", d)
    spf = [f for f in findings if f.id == "dns-spf-all"]
    assert len(spf) == 1 and spf[0].severity == Severity.HIGH


def test_spf_neutral_flagged():
    d = _dns(txt=["v=spf1 ?all"])
    findings, _ = analyze_dns_security("example.com", d)
    assert any(f.id == "dns-spf-neutral" for f in findings)


def test_multiple_spf_records():
    d = _dns(txt=["v=spf1 -all", "v=spf1 include:x.com -all"])
    findings, _ = analyze_dns_security("example.com", d)
    assert any(f.id == "dns-spf-multiple" for f in findings)


def test_dmarc_none_policy():
    d = _dns(dmarc_records=["v=DMARC1; p=none"], dmarc_present=True)
    findings, _ = analyze_dns_security("example.com", d)
    ids = {f.id for f in findings}
    assert "dns-dmarc-none" in ids
    assert "dns-dmarc-noreport" in ids  # no rua= either


def test_dmarc_quarantine_and_no_reporting():
    d = _dns(dmarc_records=["v=DMARC1; p=quarantine"])
    findings, _ = analyze_dns_security("example.com", d)
    sev = {f.id: f.severity for f in findings}
    assert sev.get("dns-dmarc-quarantine") == Severity.LOW
    assert sev.get("dns-dmarc-noreport") == Severity.LOW


def test_missing_caa_is_info():
    d = _dns(caa_present=False)
    findings, _ = analyze_dns_security("example.com", d)
    caa = [f for f in findings if f.id == "dns-caa-missing"]
    assert len(caa) == 1 and caa[0].severity == Severity.INFO


def test_single_nameserver():
    d = _dns(ns=["ns1.example.com"])
    findings, _ = analyze_dns_security("example.com", d)
    assert any(f.id == "dns-ns-single" for f in findings)


def test_lookup_errors_are_skipped_not_failed():
    d = _dns(
        lookup_status={"a": "error", "aaaa": "error", "mx": "error", "txt": "error",
                       "ns": "error", "dmarc": "error", "caa": "error"},
        a=[], aaaa=[], mx=[], txt=[], ns=[],
        spf_present=False, dmarc_present=False, caa_present=False, dmarc_records=[],
    )
    findings, outcomes = analyze_dns_security("example.com", d)
    assert findings == []
    executed = _outcomes_executed(outcomes)
    # address check: a/aaaa errored -> skipped; everything else errored -> skipped
    assert executed == []
    assert len(outcomes) > 0  # checks were attempted but skipped


def test_no_mail_domain_lower_severity():
    d = _dns(mx=[], txt=["v=spf1 -all"], spf_present=True,
             dmarc_present=False, dmarc_records=[])
    findings, _ = analyze_dns_security("example.com", d)
    sev = {f.id: f.severity for f in findings}
    assert sev.get("dns-spf-missing") is None  # spf present
    assert sev.get("dns-dmarc-missing") == Severity.LOW  # no MX -> LOW not MEDIUM


def test_findings_are_dns_category():
    d = _dns(caa_present=False)
    findings, _ = analyze_dns_security("example.com", d)
    assert all(f.category == Category.DNS for f in findings)
