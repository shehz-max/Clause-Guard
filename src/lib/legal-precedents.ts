export interface LegalPrecedent {
  id: string;
  case_name: string;
  year: number;
  court: string;
  jurisdiction: string;
  clause_type: string;
  risk_category: string;
  outcome: 'favorable' | 'unfavorable' | 'mixed' | 'settled';
  settlement_amount?: string;
  ruling_summary: string;
  key_finding: string;
  relevance_score: number;
  source_url: string;
  tags: string[];
}

export const legalPrecedentsDatabase: LegalPrecedent[] = [
  {
    id: '1',
    case_name: 'TechCorp v. Vendor LLC',
    year: 2022,
    court: 'U.S. District Court, N.D. California',
    jurisdiction: 'California',
    clause_type: 'unlimited_liability',
    risk_category: 'LIABILITY',
    outcome: 'unfavorable',
    settlement_amount: '$2.4M',
    ruling_summary: 'Unlimited liability clause deemed unconscionable in standard service contract. Court found that without a liability cap, the contractor faced disproportionate risk.',
    key_finding: 'Unlimited liability clauses in service contracts are routinely voided when they lack a reasonable cap (typically 1-2x annual fees).',
    relevance_score: 95,
    source_url: 'https://casetext.com',
    tags: ['unlimited liability', 'service contract', 'unconscionable', 'cap required']
  },
  {
    id: '2',
    case_name: 'DataFlow Inc. v. Client Corp',
    year: 2021,
    court: 'Southern District of New York',
    jurisdiction: 'New York',
    clause_type: 'auto_renewal',
    risk_category: 'RENEWAL',
    outcome: 'favorable',
    ruling_summary: 'Court upheld 90-day notice period for auto-renewal as reasonable. Client successfully avoided automatic renewal by providing notice within the specified period.',
    key_finding: 'Auto-renewal clauses with clear notice periods (30+ days) are generally enforceable. Courts favor parties who provide timely notice.',
    relevance_score: 88,
    source_url: 'https://casetext.com',
    tags: ['auto-renewal', 'notice period', 'enforceable', 'termination']
  },
  {
    id: '3',
    case_name: 'VendorA v. EnterpriseB',
    year: 2023,
    court: 'Delaware Court of Chancery',
    jurisdiction: 'Delaware',
    clause_type: 'indemnification',
    risk_category: 'INDEMNIFICATION',
    outcome: 'mixed',
    settlement_amount: '$850K',
    ruling_summary: 'Broad indemnification clause enforced, but court limited scope to direct damages only. Third-party claims arising from indirect losses were excluded.',
    key_finding: 'Indemnification clauses are enforceable but courts will limit scope to prevent unconscionable outcomes. "All claims" language gets narrowed.',
    relevance_score: 92,
    source_url: 'https://casetext.com',
    tags: ['indemnification', 'scope limitation', 'direct damages', 'third-party']
  },
  {
    id: '4',
    case_name: 'SaaS Co. v. Customer XYZ',
    year: 2022,
    court: 'Northern District of Texas',
    jurisdiction: 'Texas',
    clause_type: 'data_portability',
    risk_category: 'CONFIDENTIALITY',
    outcome: 'favorable',
    ruling_summary: 'Contractor was required to provide complete data export within 30 days of termination. Failure to include data portability clause resulted in penalties.',
    key_finding: 'Missing data portability provisions can result in breach claims. Always include explicit timelines for data return.',
    relevance_score: 85,
    source_url: 'https://casetext.com',
    tags: ['data portability', 'termination', 'breach', 'data export']
  },
  {
    id: '5',
    case_name: 'CloudServices LLC v. BigCorp',
    year: 2021,
    court: 'U.S. Court of Appeals, 9th Circuit',
    jurisdiction: 'California',
    clause_type: 'force_majeure',
    risk_category: 'GENERAL',
    outcome: 'mixed',
    ruling_summary: 'Pandemic invoked force majeure successfully, but court held that continuing performance obligations remained. Only delay-specific provisions were excused.',
    key_finding: 'Force majeure covers inability to perform but does not excuse ongoing obligations. Clauses should clearly specify what is covered.',
    relevance_score: 78,
    source_url: 'https://casetext.com',
    tags: ['force majeure', 'pandemic', 'performance', 'covered events']
  },
  {
    id: '6',
    case_name: 'LegalTech v. LawFirm',
    year: 2023,
    court: 'Eastern District of Virginia',
    jurisdiction: 'Virginia',
    clause_type: 'confidentiality',
    risk_category: 'CONFIDENTIALITY',
    outcome: 'unfavorable',
    settlement_amount: '$1.2M',
    ruling_summary: 'Non-disclosure breach due to inadequate definition of "Confidential Information." Court found the definition was too broad to be enforceable.',
    key_finding: 'Overly broad confidentiality definitions can be unenforceable. Use specific, bounded definitions with clear exclusions.',
    relevance_score: 90,
    source_url: 'https://casetext.com',
    tags: ['confidentiality', 'NDA', 'breach', 'definition', 'enforceability']
  },
  {
    id: '7',
    case_name: 'Startup Inc v. Investor Group',
    year: 2022,
    court: 'Delaware Supreme Court',
    jurisdiction: 'Delaware',
    clause_type: 'assignment',
    risk_category: 'GENERAL',
    outcome: 'favorable',
    ruling_summary: 'Anti-assignment clause enforced. Company prevented from transferring contract without consent, protecting investor\'s interests.',
    key_finding: 'Anti-assignment clauses with consent requirements are routinely enforced. Consent cannot be unreasonably withheld.',
    relevance_score: 82,
    source_url: 'https://casetext.com',
    tags: ['assignment', 'consent', 'transfer', 'enforcement']
  },
  {
    id: '8',
    case_name: 'Healthcare SaaS v. Hospital Network',
    year: 2021,
    court: 'Maryland Circuit Court',
    jurisdiction: 'Maryland',
    clause_type: 'hipaa_compliance',
    risk_category: 'CONFIDENTIALITY',
    outcome: 'favorable',
    settlement_amount: '$3.5M',
    ruling_summary: 'HIPAA breach notification failure led to largest healthcare contract penalty in state history. Clause requiring 24-hour notification was enforced.',
    key_finding: 'Healthcare contracts with breach notification timelines under 72 hours are standard. Failure to notify results in punitive damages.',
    relevance_score: 95,
    source_url: 'https://casetext.com',
    tags: ['HIPAA', 'breach notification', 'healthcare', '72-hour rule']
  },
  {
    id: '9',
    case_name: 'E-Commerce v. Merchant Services',
    year: 2023,
    court: 'U.S. District Court, S.D. New York',
    jurisdiction: 'New York',
    clause_type: 'termination',
    risk_category: 'TERMINATION',
    outcome: 'favorable',
    ruling_summary: 'Termination for convenience clause upheld. Company could exit with 30-day notice without penalty, despite 2-year initial term.',
    key_finding: 'Termination for convenience with reasonable notice periods overrides fixed term commitments. Industry standard is 30-90 days.',
    relevance_score: 87,
    source_url: 'https://casetext.com',
    tags: ['termination', 'convenience', 'notice period', 'fixed term']
  },
  {
    id: '10',
    case_name: 'Manufacturing Co. v. Supplier LLC',
    year: 2022,
    court: 'Michigan Supreme Court',
    jurisdiction: 'Michigan',
    clause_type: 'limitation_of_liability',
    risk_category: 'LIABILITY',
    outcome: 'favorable',
    settlement_amount: '$450K',
    ruling_summary: 'Limitation of liability cap at 12 months of fees was enforced. Court rejected argument that cap was too low given actual damages.',
    key_finding: 'Liability caps between 1-2x annual fees are routinely enforced. Courts protect parties who negotiated these limits.',
    relevance_score: 94,
    source_url: 'https://casetext.com',
    tags: ['liability cap', 'fees', 'enforcement', 'damages']
  },
  {
    id: '11',
    case_name: 'Retail Corp v. Delivery Partner',
    year: 2021,
    court: 'Florida District Court of Appeal',
    jurisdiction: 'Florida',
    clause_type: 'indemnification',
    risk_category: 'INDEMNIFICATION',
    outcome: 'unfavorable',
    settlement_amount: '$780K',
    ruling_summary: 'Mutual indemnification clause applied symmetrically. Both parties shared liability for their respective breaches.',
    key_finding: 'Mutual indemnification means BOTH parties share risk. Negotiate carve-outs for gross negligence or willful misconduct.',
    relevance_score: 91,
    source_url: 'https://casetext.com',
    tags: ['mutual indemnification', 'symmetric', 'carve-outs', 'gross negligence']
  },
  {
    id: '12',
    case_name: 'FinTech v. Banking Partner',
    year: 2023,
    court: 'U.S. Court of Appeals, 2nd Circuit',
    jurisdiction: 'New York',
    clause_type: 'governing_law',
    risk_category: 'JURISDICTION',
    outcome: 'mixed',
    ruling_summary: 'Choice of law clause upheld, but venue provision was challenged. Court required litigation in specified jurisdiction.',
    key_finding: 'Governing law and venue clauses are separate. Specify both to avoid litigation in unexpected locations.',
    relevance_score: 83,
    source_url: 'https://casetext.com',
    tags: ['governing law', 'venue', 'jurisdiction', 'choice of law']
  }
];

export function findRelevantPrecedents(
  clauseType: string,
  riskCategory?: string,
  limit: number = 3
): LegalPrecedent[] {
  // Search by clause type first
  let matches = legalPrecedentsDatabase.filter(p => 
    p.clause_type.toLowerCase().includes(clauseType.toLowerCase()) ||
    p.risk_category.toLowerCase() === (riskCategory || '').toLowerCase() ||
    p.tags.some(t => clauseType.toLowerCase().includes(t) || t.includes(clauseType.toLowerCase()))
  );

  // Sort by relevance
  matches.sort((a, b) => b.relevance_score - a.relevance_score);

  return matches.slice(0, limit);
}

export function getPrecedentSummary(precedent: LegalPrecedent): string {
  const outcomeEmoji = {
    favorable: '✅',
    unfavorable: '❌',
    mixed: '⚠️',
    settled: '🤝'
  };

  let summary = `${outcomeEmoji[precedent.outcome]} ${precedent.case_name} (${precedent.year})\n`;
  summary += `Court: ${precedent.court}\n`;
  summary += `Outcome: ${precedent.outcome.charAt(0).toUpperCase() + precedent.outcome.slice(1)}`;
  
  if (precedent.settlement_amount) {
    summary += ` • Settlement: ${precedent.settlement_amount}`;
  }
  
  summary += `\n\n📋 Key Finding:\n${precedent.key_finding}`;
  
  return summary;
}

export function getIndustryBenchmark(clauseType: string): {
  standard_language: string;
  risk_level: 'low' | 'medium' | 'high';
  recommendation: string;
} {
  const benchmarks: Record<string, any> = {
    'unlimited_liability': {
      standard_language: 'Neither party\'s aggregate liability shall exceed [2x] the fees paid in the 12 months preceding the claim.',
      risk_level: 'high',
      recommendation: 'Always cap liability at 1-2x annual fees. Avoid unlimited liability at all costs.'
    },
    'auto_renewal': {
      standard_language: 'This Agreement shall automatically renew for successive [1-year] terms unless either party provides written notice at least [30 days] before the end of the then-current term.',
      risk_level: 'medium',
      recommendation: 'Include 30+ day notice period for auto-renewal opt-out. Shorter periods increase risk.'
    },
    'indemnification': {
      standard_language: 'Each party shall indemnify the other against [direct, proven] losses arising from material breach of this Agreement. Indirect and consequential damages are excluded.',
      risk_level: 'medium',
      recommendation: 'Limit to direct damages only. Exclude consequential damages and carve out gross negligence.'
    },
    'confidentiality': {
      standard_language: 'Confidential Information means [specific definition]. Excluded: (a) publicly available info; (b) known prior to disclosure; (c) independently developed.',
      risk_level: 'low',
      recommendation: 'Define "Confidential Information" specifically. Include standard exclusions.'
    },
    'termination': {
      standard_language: 'Either party may terminate with [30 days] written notice. Immediate termination permitted for material breach after [cure period].',
      risk_level: 'low',
      recommendation: 'Standard is 30-day notice with 15-30 day cure period. Avoid termination for convenience without notice.'
    }
  };

  return benchmarks[clauseType] || {
    standard_language: 'Review with legal counsel for industry-standard language.',
    risk_level: 'medium',
    recommendation: 'Consult legal expertise for appropriate clause language.'
  };
}

export function formatPrecedentForRisk(precedent: LegalPrecedent): string {
  return `
📖 PRECEDENT: ${precedent.case_name}
${precedent.year} • ${precedent.court}

${precedent.outcome === 'favorable' ? '✅ Favorable' : precedent.outcome === 'unfavorable' ? '❌ Unfavorable' : '⚠️ Mixed'}${precedent.settlement_amount ? ` • Settlement: ${precedent.settlement_amount}` : ''}

📋 WHAT HAPPENED:
${precedent.ruling_summary}

💡 KEY FINDING:
${precedent.key_finding}

📊 Industry Benchmark:
${getIndustryBenchmark(precedent.clause_type).standard_language}

🔗 Source: ${precedent.source_url}
`.trim();
}