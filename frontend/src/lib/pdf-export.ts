import { jsPDF } from "jspdf";
import { ScanResult } from "@/types/security";

export function exportScanReportPdf(scan: ScanResult) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  let y = 46;

  // Header Banner
  doc.setFillColor(5, 5, 5);
  doc.rect(0, 0, pageWidth, 108, "F");

  doc.setTextColor(192, 192, 192);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("HEXSHIELD SECURITY INTELLIGENCE REPORT", margin, y);

  y += 22;
  doc.setTextColor(232, 236, 239);
  doc.setFontSize(20);
  doc.text(scan.domain, margin, y);

  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(135, 145, 156);
  const modeLabel =
    scan.scan_mode === "live" ? "LIVE NON-INVASIVE INSPECTION" : "SIMULATED DEMONSTRATION REPORT";
  doc.text(`${scan.normalized_url}  •  ${modeLabel}`, margin, y);

  // Score Box on right
  doc.setFillColor(10, 10, 10);
  doc.setDrawColor(160, 160, 160);
  doc.roundedRect(pageWidth - margin - 108, 24, 108, 62, 6, 6, "FD");
  doc.setTextColor(232, 236, 239);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(`${scan.overall_score}/100`, pageWidth - margin - 54, 54, { align: "center" });
  doc.setFontSize(9);
  doc.setTextColor(192, 192, 192);
  doc.text(`GRADE ${scan.overall_grade} • ${scan.risk_classification.toUpperCase()}`, pageWidth - margin - 54, 72, {
    align: "center",
  });

  y = 132;
  doc.setTextColor(20, 26, 36);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Executive Summary & Telemetry", margin, y);

  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(60, 70, 84);
  doc.text(`Scan ID: ${scan.scan_id}`, margin, y);
  doc.text(`Timestamp: ${new Date(scan.timestamp).toUTCString()}`, margin + 220, y);
  y += 15;
  doc.text(`Resolved IP: ${scan.ip_address || "N/A"}`, margin, y);
  doc.text(`HTTPS Enforced: ${scan.https_enforced ? "Yes" : "No"}`, margin + 220, y);
  y += 15;
  doc.text(
    `Checks: ${scan.summary.passed_checks}/${scan.summary.total_checks} passed  |  Critical: ${scan.summary.critical_count}  High: ${scan.summary.high_count}  Medium: ${scan.summary.medium_count}  Low: ${scan.summary.low_count}`,
    margin,
    y
  );

  // SSL Details
  if (scan.ssl_details) {
    y += 28;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(20, 26, 36);
    doc.text("SSL / TLS Certificate Inspection", margin, y);

    y += 16;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(60, 70, 84);
    doc.text(
      `Status: ${scan.ssl_details.valid ? "Valid" : "Attention Required"}  |  Protocol: ${scan.ssl_details.protocol || "N/A"}  |  Cipher: ${scan.ssl_details.cipher || "N/A"}`,
      margin,
      y
    );
    y += 14;
    doc.text(
      `Issuer: ${scan.ssl_details.issuer || "Unknown"}  |  Days Remaining: ${scan.ssl_details.days_remaining ?? "N/A"}`,
      margin,
      y
    );
  }

  // Findings Section
  y += 30;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(20, 26, 36);
  doc.text(`Security Findings (${scan.findings.length})`, margin, y);
  y += 14;

  if (scan.findings.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(16, 120, 80);
    doc.text("No configuration weaknesses detected in checked categories.", margin, y + 6);
  } else {
    scan.findings.forEach((finding, idx) => {
      if (y > 720) {
        doc.addPage();
        y = 48;
      }

      doc.setDrawColor(220, 225, 232);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(margin, y, pageWidth - margin * 2, 74, 4, 4, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      if (finding.severity === "CRITICAL" || finding.severity === "HIGH") {
        doc.setTextColor(200, 32, 28);
      } else if (finding.severity === "MEDIUM") {
        doc.setTextColor(190, 110, 10);
      } else {
        doc.setTextColor(35, 85, 160);
      }
      doc.text(`[${finding.severity}] ${idx + 1}. ${finding.title}`, margin + 10, y + 16);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(55, 65, 81);
      const descLines = doc.splitTextToSize(finding.description, pageWidth - margin * 2 - 20);
      doc.text(descLines.slice(0, 2), margin + 10, y + 32);

      doc.setTextColor(20, 83, 45);
      const remLines = doc.splitTextToSize(
        `Remediation: ${finding.remediation}`,
        pageWidth - margin * 2 - 20
      );
      doc.text(remLines.slice(0, 2), margin + 10, y + 54);

      y += 84;
    });
  }

  doc.save(`hexashield-report-${scan.domain.replace(/[^a-z0-9.-]/gi, "_")}.pdf`);
}
