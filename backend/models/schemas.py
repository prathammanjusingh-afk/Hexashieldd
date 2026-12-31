from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import AliasChoices, BaseModel, Field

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
    DNS = "DNS & Domain Posture"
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
    remediation_snippet: Optional[str] = Field(
        default=None,
        serialization_alias="remediationSnippet",
        validation_alias=AliasChoices("remediationSnippet", "remediation_snippet"),
    )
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
    # None = trust not evaluated (inspection failed); True = chain verified
    # against system trust store; False = handshake fell back to unverified
    # (self-signed, untrusted CA, or expired chain).
    trusted: Optional[bool] = None
    error: Optional[str] = None

class DNSRecordSummary(BaseModel):
    a: List[str] = Field(default_factory=list)
    aaaa: List[str] = Field(default_factory=list)
    mx: List[Dict[str, Any]] = Field(default_factory=list)
    txt: List[str] = Field(default_factory=list)
    ns: List[str] = Field(default_factory=list)
    spf_present: bool = False
    dmarc_present: bool = False
    caa_present: bool = False
    dmarc_records: List[str] = Field(default_factory=list)
    lookup_status: Dict[str, str] = Field(default_factory=dict)

class TechDetection(BaseModel):
    name: str
    category: str
    confidence: str
    evidence: str

class CookieDetail(BaseModel):
    name: str
    secure: bool
    http_only: bool = Field(
        serialization_alias="httpOnly",
        validation_alias=AliasChoices("httpOnly", "http_only"),
    )
    same_site: str = Field(
        serialization_alias="sameSite",
        validation_alias=AliasChoices("sameSite", "same_site"),
    )
    path: str
    issues: List[str] = Field(default_factory=list)

class ScanSummary(BaseModel):
    total_checks: int
    passed_checks: int
    failed_checks: int
    skipped_checks: int = 0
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
    risk_classification: Optional[str] = None
    scan_mode: str = "live"
    http_status: Optional[int] = None
    https_enforced: bool = False
    missing_headers: List[str] = Field(default_factory=list)
    summary: ScanSummary
    categories: Dict[str, CategoryScore]
    findings: List[Finding]
    ssl_details: Optional[SSLDetails] = None
    dns_details: Optional[DNSRecordSummary] = None
    headers_detected: Dict[str, str] = Field(default_factory=dict)
    cookies_detected: List[CookieDetail] = Field(default_factory=list)
    technologies: List[TechDetection] = Field(default_factory=list)

class ScanRequest(BaseModel):
    url: str
    authorized_confirmation: bool = True
    timeout_ms: int = Field(default=8000, ge=500, le=30000)
    include_dns: bool = True
    include_cookies: bool = True
