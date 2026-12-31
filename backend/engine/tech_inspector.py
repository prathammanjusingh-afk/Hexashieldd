from typing import List, Dict, Optional
from models.schemas import TechDetection, DNSRecordSummary

def detect_technologies(headers: Dict[str, str], html_snippet: str, dns_info: Optional[DNSRecordSummary]) -> List[TechDetection]:
    detected = []

    if "server" in headers:
        detected.append(TechDetection(name=headers["server"], category="Web Server", confidence="High", evidence=f"Server: {headers['server']}"))

    if "x-powered-by" in headers:
        detected.append(TechDetection(name=headers["x-powered-by"], category="Runtime", confidence="High", evidence=f"X-Powered-By: {headers['x-powered-by']}"))

    if "__next_data__" in html_snippet.lower():
        detected.append(TechDetection(name="Next.js", category="Frontend Framework", confidence="High", evidence="DOM marker"))

    if dns_info and any("awsdns" in n.lower() for n in dns_info.ns):
        detected.append(TechDetection(name="AWS Route 53", category="DNS", confidence="Medium", evidence="NS records"))

    return detected
