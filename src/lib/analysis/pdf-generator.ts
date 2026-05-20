import jsPDF from 'jspdf';

export interface AnalysisReport {
  documentName: string;
  filename: string;
  analysisDate: string;
  summary: string;
  overallRiskScore: number;
  riskLevel: string;
  overallConfidence: number;
  benchmarkScore: number;
  risks: RiskData[];
  clauses: ClauseData[];
  keyDates: KeyDateData[];
  comparisons: ComparisonData[];
}

export interface RiskData {
  title: string;
  severity: string;
  description: string;
  recommendation: string;
  confidence: number;
  negotiation?: {
    suggested_replacement: string;
    explanation: string;
    what_to_say: string;
  };
}

export interface ClauseData {
  clause_title: string;
  plain_english: string;
  is_standard: boolean;
}

export interface KeyDateData {
  label: string;
  date: string;
  type: string;
  category: string;
  urgency: string;
}

export interface ComparisonData {
  topic: string;
  contract_stance: string;
  best_practice: string;
  alignment: string;
}

function getSeverityColor(severity: string): [number, number, number] {
  switch (severity) {
    case 'high': return [220, 38, 38]; // Red
    case 'medium': return [217, 119, 6]; // Amber
    default: return [34, 197, 94]; // Green
  }
}

function getRiskLevelColor(level: string): [number, number, number] {
  switch (level.toLowerCase()) {
    case 'high': return [220, 38, 38];
    case 'medium': return [217, 119, 6];
    default: return [34, 197, 94];
  }
}

export async function generatePDFReport(data: AnalysisReport): Promise<Blob> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let yPos = margin;
  
  const accentColor = [13, 148, 136]; // Teal
  const darkColor = [30, 41, 59]; // Navy
  const lightGray = [148, 163, 184];
  
  // Helper function to add new page if needed
  const checkPageBreak = (requiredSpace: number) => {
    if (yPos + requiredSpace > pageHeight - margin) {
      doc.addPage();
      yPos = margin;
    }
  };
  
  // Helper function to wrap text
  const addWrappedText = (text: string, x: number, maxWidth: number, lineHeight: number = 6): number => {
    const lines = doc.splitTextToSize(text, maxWidth);
    lines.forEach((line: string) => {
      doc.text(line, x, yPos);
      yPos += lineHeight;
    });
    return yPos;
  };
  
  // ========== HEADER ==========
  // Logo/Brand bar
  doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.rect(0, 0, pageWidth, 25, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('ClauseGuard', margin, 12);
  
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('AI-Powered Contract Analysis', margin, 18);
  
  yPos = 40;
  
  // ========== REPORT TITLE ==========
  doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('Risk Analysis Report', margin, yPos);
  yPos += 10;
  
  // Document info
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.text(`Document: ${data.documentName}`, margin, yPos);
  yPos += 5;
  doc.text(`Generated: ${data.analysisDate}`, margin, yPos);
  yPos += 12;
  
  // ========== EXECUTIVE SUMMARY BOX ==========
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, yPos, pageWidth - margin * 2, 40, 3, 3, 'F');
  
  yPos += 8;
  
  // Risk Score
  const scoreColor = getRiskLevelColor(data.riskLevel);
  doc.setFontSize(32);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(scoreColor[0], scoreColor[1], scoreColor[2]);
  doc.text(`${data.overallRiskScore}`, margin + 5, yPos + 10);
  
  doc.setFontSize(10);
  doc.setTextColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.text('/100', margin + 28, yPos + 10);
  
  doc.setFontSize(10);
  doc.text(`Risk Level: ${data.riskLevel.toUpperCase()}`, margin + 45, yPos + 8);
  
  // Confidence
  doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
  doc.text(`AI Confidence: ${data.overallConfidence}%`, margin + 45, yPos + 14);
  
  // Benchmark
  doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.text(`Industry Benchmark: ${data.benchmarkScore}%`, margin + 100, yPos + 8);
  
  yPos += 35;
  
  // ========== SUMMARY ==========
  yPos += 5;
  doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.rect(margin, yPos, 4, 15, 'F');
  doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Executive Summary', margin + 10, yPos + 10);
  yPos += 20;
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  addWrappedText(data.summary, margin, pageWidth - margin * 2, 5);
  yPos += 10;
  
  // ========== RISKS SECTION ==========
  yPos += 5;
  checkPageBreak(40);
  
  doc.setFillColor(220, 38, 38);
  doc.rect(margin, yPos, 4, 15, 'F');
  doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Identified Risks', margin + 10, yPos + 10);
  
  doc.setFontSize(10);
  doc.setTextColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.text(`(${data.risks.length} issues found)`, margin + 70, yPos + 10);
  yPos += 20;
  
  data.risks.forEach((risk, index) => {
    checkPageBreak(80);
    
    const severityRGB = getSeverityColor(risk.severity);
    
    // Risk card background
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, yPos, pageWidth - margin * 2, risk.negotiation ? 55 : 35, 2, 2, 'F');
    
    // Severity indicator
    doc.setFillColor(severityRGB[0], severityRGB[1], severityRGB[2]);
    doc.rect(margin, yPos, 3, risk.negotiation ? 55 : 35, 'F');
    
    // Title
    doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`${index + 1}. ${risk.title}`, margin + 10, yPos + 8);
    
    // Severity badge
    doc.setFontSize(8);
    doc.setFillColor(severityRGB[0], severityRGB[1], severityRGB[2]);
    const severityText = risk.severity.toUpperCase();
    doc.text(severityText, margin + 140, yPos + 8);
    
    // Confidence
    doc.setTextColor(lightGray[0], lightGray[1], lightGray[2]);
    doc.text(`${risk.confidence}%`, margin + 160, yPos + 8);
    
    // Description
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    addWrappedText(risk.description, margin + 10, pageWidth - margin * 2 - 20, 4);
    yPos += 15;
    
    // Recommendation
    doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.text('Recommendation:', margin + 10, yPos);
    doc.setFont('helvetica', 'normal');
    addWrappedText(risk.recommendation, margin + 10, pageWidth - margin * 2 - 20, 4);
    yPos += 12;
    
    // Negotiation suggestion
    if (risk.negotiation?.suggested_replacement) {
      checkPageBreak(30);
      doc.setFillColor(13, 148, 136, 0.1);
      doc.rect(margin + 10, yPos, pageWidth - margin * 2 - 20, 25, 'F');
      
      doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text('SUGGESTED REPLACEMENT:', margin + 15, yPos + 6);
      
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const replacement = risk.negotiation.suggested_replacement.length > 150 
        ? risk.negotiation.suggested_replacement.substring(0, 150) + '...' 
        : risk.negotiation.suggested_replacement;
      addWrappedText(replacement, margin + 15, pageWidth - margin * 2 - 30, 4);
      yPos += 30;
    }
    
    yPos += 10;
  });
  
  // ========== KEY DATES SECTION ==========
  if (data.keyDates.length > 0) {
    checkPageBreak(50);
    yPos += 5;
    
    doc.setFillColor(217, 119, 6);
    doc.rect(margin, yPos, 4, 15, 'F');
    doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Key Deadlines', margin + 10, yPos + 10);
    yPos += 20;
    
    data.keyDates.forEach((date) => {
      checkPageBreak(20);
      
      const urgencyColor = date.urgency === 'high' ? [220, 38, 38] : 
                          date.urgency === 'medium' ? [217, 119, 6] : [34, 197, 94];
      
      doc.setFillColor(urgencyColor[0], urgencyColor[1], urgencyColor[2]);
      doc.circle(margin + 5, yPos + 3, 3, 'F');
      
      doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(date.label, margin + 12, yPos + 4);
      
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(date.date, margin + 80, yPos + 4);
      
      doc.setFontSize(8);
      doc.setFillColor(urgencyColor[0], urgencyColor[1], urgencyColor[2], 0.2);
      doc.roundedRect(margin + 130, yPos - 2, 30, 10, 2, 2, 'F');
      doc.setTextColor(urgencyColor[0], urgencyColor[1], urgencyColor[2]);
      doc.text(date.urgency.toUpperCase(), margin + 133, yPos + 4);
      
      yPos += 15;
    });
  }
  
  // ========== FOOTER ==========
  doc.setFontSize(8);
  doc.setTextColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.text('Generated by ClauseGuard - AI-Powered Contract Analysis', margin, pageHeight - 10);
  doc.text(`Page 1 of ${doc.getNumberOfPages()}`, pageWidth - margin - 15, pageHeight - 10);
  
  // Return as blob
  return doc.output('blob');
}

export function downloadPDFReport(data: AnalysisReport, filename?: string) {
  generatePDFReport(data).then((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `${data.documentName}_RiskReport_${new Date().toISOString().split('T')[0]}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  });
}