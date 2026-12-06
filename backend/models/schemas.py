from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, HttpUrl
from datetime import datetime

class Severity(str, Enum):
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    INFO = "INFO"

class Category(str, Enum):
    HEADERS = "HTTP Security Headers"
    SSL = "SSL / TLS Encryption"
    COOKIES = "Cookie Security"
    METADATA = "Information Disclosure"
    CONFIG = "Security Configuration"

class Finding(BaseModel):
    id: str
    category: Category
    severity: Severity
    title: str
    description: str
    impact: str
    remediation: str
    evidence: Optional[str] = None
    references: List[str] = Field(default_factory=list)

class CategoryScore(BaseModel):
    name: str
    score: int
    grade: str
    passed: int
    failed: int
    findings: List[Finding] = Field(default_factory=list)

class SSLDetails(BaseModel):
    valid: bool
    issuer: Optional[str] = None
    subject: Optional[str] = None
    protocol: Optional[str] = None
    cipher: Optional[str] = None
    expires_at: Optional[str] = None
    days_remaining: Optional[int] = None
    san_list: List[str] = Field(default_factory=list)
    is_expired: bool = False
    error: Optional[str] = None

class ScanSummary(BaseModel):
    total_checks: int
    passed_checks: int
    failed_checks: int
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    info_count: int

class ScanResult(BaseModel):
    scan_id: str
    target_url: str
    normalized_url: str
    domain: str
    ip_address: Optional[str] = None
    timestamp: str
    duration_ms: int
    overall_score: int
    overall_grade: str
    summary: ScanSummary
    categories: Dict[str, CategoryScore]
    findings: List[Finding]
    ssl_details: Optional[SSLDetails] = None
    headers_detected: Dict[str, str] = Field(default_factory=dict)
    cookies_detected: List[Dict[str, Any]] = Field(default_factory=list)

class ScanRequest(BaseModel):
    url: str
    authorized_confirmation: bool = True

class HistoryItem(BaseModel):
    scan_id: str
    target_url: str
    domain: str
    overall_score: int
    overall_grade: str
    timestamp: str
    findings_count: int
    critical_count: int
