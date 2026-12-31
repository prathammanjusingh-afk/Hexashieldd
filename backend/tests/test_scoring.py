import pytest
from engine.scoring import calculate_category_score, summarize_scan
from models.schemas import Finding, Severity, Category

def test_calculate_category_score():
    findings = [
        Finding(id="f1", category=Category.HEADERS, severity=Severity.HIGH, title="T1", description="D1", impact="I1", remediation="R1"),
        Finding(id="f2", category=Category.HEADERS, severity=Severity.MEDIUM, title="T2", description="D2", impact="I2", remediation="R2"),
    ]

    cat_score = calculate_category_score(Category.HEADERS, findings)

    # 100 - 15 (HIGH) - 8 (MEDIUM) = 77
    assert cat_score.score == 77
    assert cat_score.failed == 2

def test_calculate_category_score_with_check_counts():
    findings = [
        Finding(id="f1", category=Category.DNS, severity=Severity.MEDIUM, title="T1", description="D1", impact="I1", remediation="R1"),
    ]
    cat_score = calculate_category_score(Category.DNS, findings, checks_total=8, checks_passed=7)
    assert cat_score.score == 92
    assert cat_score.passed == 7
    assert cat_score.failed == 1

def test_summarize_scan():
    findings = [
        Finding(id="f1", category=Category.HEADERS, severity=Severity.HIGH, title="T1", description="D1", impact="I1", remediation="R1"),
        Finding(id="f2", category=Category.COOKIES, severity=Severity.MEDIUM, title="T2", description="D2", impact="I2", remediation="R2"),
    ]

    summary = summarize_scan(findings, total_checks=10, passed_checks=8, skipped_checks=2)
    assert summary.total_checks == 10
    assert summary.passed_checks == 8
    assert summary.failed_checks == 2
    assert summary.skipped_checks == 2
    assert summary.high_count == 1
    assert summary.medium_count == 1
