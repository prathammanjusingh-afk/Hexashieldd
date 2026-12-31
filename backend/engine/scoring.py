from typing import List, Dict, Optional
from models.schemas import Finding, Severity, CategoryScore, ScanSummary

def calculate_category_score(
    category_name: str,
    findings: List[Finding],
    checks_total: Optional[int] = None,
    checks_passed: Optional[int] = None,
) -> CategoryScore:
    category_findings = [f for f in findings if f.category == category_name]

    # Base score of 100
    score = 100

    # Deductions based on severity
    for f in category_findings:
        if f.severity == Severity.CRITICAL: score -= 25
        elif f.severity == Severity.HIGH: score -= 15
        elif f.severity == Severity.MEDIUM: score -= 8
        elif f.severity == Severity.LOW: score -= 3

    score = max(0, min(100, score))

    # Calculate grade (simplified mapping)
    if score >= 90: grade = "A"
    elif score >= 80: grade = "B"
    elif score >= 70: grade = "C"
    elif score >= 60: grade = "D"
    else: grade = "F"

    if checks_total is not None and checks_passed is not None:
        passed = max(0, checks_passed)
        failed = max(0, checks_total - checks_passed)
    else:
        passed = 0
        failed = len(category_findings)

    return CategoryScore(
        name=category_name,
        score=score,
        grade=grade,
        passed=passed,
        failed=failed,
        findings=category_findings
    )

def summarize_scan(
    findings: List[Finding],
    total_checks: int,
    passed_checks: int,
    skipped_checks: int = 0,
) -> ScanSummary:
    return ScanSummary(
        total_checks=total_checks,
        passed_checks=passed_checks,
        failed_checks=max(0, total_checks - passed_checks),
        skipped_checks=skipped_checks,
        critical_count=len([f for f in findings if f.severity == Severity.CRITICAL]),
        high_count=len([f for f in findings if f.severity == Severity.HIGH]),
        medium_count=len([f for f in findings if f.severity == Severity.MEDIUM]),
        low_count=len([f for f in findings if f.severity == Severity.LOW]),
        info_count=len([f for f in findings if f.severity == Severity.INFO]),
    )
