export interface LegalTerm {
  term: string;
  definition: string;
  plainEnglish: string;
  riskContext?: string;
  example?: string;
}

export const legalTermsDatabase: LegalTerm[] = [
  {
    term: "indemnify",
    definition: "To compensate someone for harm or loss; to hold harmless",
    plainEnglish: "You will pay for any claims or costs if the other party gets sued",
    riskContext: "HIGH RISK: Can mean unlimited financial exposure",
    example: "Party A shall indemnify Party B against all claims"
  },
  {
    term: "shall",
    definition: "Mandatory obligation; must do",
    plainEnglish: "Must do - no exceptions allowed",
    riskContext: "STRICT: Creates a binding legal obligation",
    example: "Client shall pay within 30 days"
  },
  {
    term: "may",
    definition: "Permission; optional action",
    plainEnglish: "Can do if you want to, but not required",
    riskContext: "FLEXIBLE: Gives discretion to the party",
    example: "Provider may terminate with 30 days notice"
  },
  {
    term: "warranties",
    definition: "Promises or guarantees about a product or service",
    plainEnglish: "Promises that something will work as promised",
    riskContext: "STANDARD: Required to fix things that break",
    example: "Vendor warrants the software will function as specified"
  },
  {
    term: "confidentiality",
    definition: "Obligation to keep information private",
    plainEnglish: "You must keep secrets - can't share with others",
    riskContext: "IMPORTANT: Protects sensitive business information",
    example: "All information shared must remain confidential"
  },
  {
    term: "liability",
    definition: "Legal responsibility for damages or injuries",
    plainEnglish: "Who pays if something goes wrong",
    riskContext: "CRITICAL: Determines financial exposure",
    example: "Contractor's liability is capped at fees paid"
  },
  {
    term: "terminate",
    definition: "End the agreement before its natural completion",
    plainEnglish: "Stop working together early",
    riskContext: "SIGNIFICANT: Affects ongoing obligations",
    example: "Either party may terminate with 60 days notice"
  },
  {
    term: "renewal",
    definition: "Extend the contract beyond its current term",
    plainEnglish: "Keep the contract going automatically",
    riskContext: "CAUTION: May lock you into unwanted terms",
    example: "Contract auto-renews for 12 months unless cancelled"
  },
  {
    term: "force majeure",
    definition: "Events beyond anyone's control (natural disasters, war)",
    plainEnglish: "Something crazy happened - can't blame anyone",
    riskContext: "PROTECTION: Shields from liability in disasters",
    example: "Neither party liable for delays due to force majeure"
  },
  {
    term: "arbitration",
    definition: "Private dispute resolution outside of courts",
    plainEnglish: "Fight it out with a neutral judge you both pick",
    riskContext: "NEUTRAL: Faster but less formal than court",
    example: "All disputes shall be resolved through arbitration"
  },
  {
    term: "governing law",
    definition: "Which state's/country's laws apply to the contract",
    plainEnglish: "Which place's rules we follow if we disagree",
    riskContext: "IMPORTANT: Different places have different rules",
    example: "Governed by the laws of the State of Delaware"
  },
  {
    term: "assignment",
    definition: "Transfer of rights or obligations to another party",
    plainEnglish: "Pass the contract to someone else",
    riskContext: "RISKY: May give your contract to strangers",
    example: "Client may not assign this agreement without consent"
  },
  {
    term: "intellectual property",
    definition: "Patents, copyrights, trademarks, trade secrets",
    plainEnglish: "Who owns the ideas and creations",
    riskContext: "CRITICAL: Controls who can use what you create",
    example: "All IP developed remains property of Client"
  },
  {
    term: "subcontract",
    definition: "Hiring another company to do part of the work",
    plainEnglish: "Let someone else do part of your job",
    riskContext: "CONCERN: Quality control issues",
    example: "Contractor may not subcontract without approval"
  },
  {
    term: "limitation of liability",
    definition: "Cap on how much money someone can owe",
    plainEnglish: "The most you might have to pay",
    riskContext: "PROTECTIVE: Limits financial exposure",
    example: "Liability capped at fees paid in last 12 months"
  },
  {
    term: "damages",
    definition: "Money awarded to make up for a loss or injury",
    plainEnglish: "What you get if someone hurts you",
    riskContext: "REMEDY: How you get compensated",
    example: "Client entitled to recover direct damages"
  },
  {
    term: "covenant",
    definition: "A promise to do or not do something",
    plainEnglish: "A promise you make in the contract",
    riskContext: "BINDING: Breaking it has consequences",
    example: "Both parties covenant to act in good faith"
  },
  {
    term: "represent",
    definition: "To state or assure something is true",
    plainEnglish: "Saying something is fact, not just opinion",
    riskContext: "SERIOUS: Can create legal liability if wrong",
    example: "Vendor represents that it has authority to contract"
  },
  {
    term: "notice",
    definition: "Official communication required by the contract",
    plainEnglish: "How you must tell the other person something",
    riskContext: "TECHNICAL: Must follow rules exactly",
    example: "All notices must be in writing and delivered by email"
  },
  {
    term: "consideration",
    definition: "Something of value exchanged between parties",
    plainEnglish: "What each side gets/gives in the deal",
    riskContext: "ESSENTIAL: Makes the contract valid",
    example: "In consideration of fees paid, Provider delivers services"
  }
];

export function getTermDefinition(term: string): LegalTerm | undefined {
  const lowerTerm = term.toLowerCase();
  return legalTermsDatabase.find(t => 
    t.term.toLowerCase() === lowerTerm || 
    lowerTerm.includes(t.term.toLowerCase()) ||
    t.term.toLowerCase().includes(lowerTerm)
  );
}

export function highlightLegalTerms(text: string): { text: string; isLegalTerm: boolean; definition?: string }[] {
  const parts: { text: string; isLegalTerm: boolean; definition?: string }[] = [];
  const words = text.split(/(\s+)/);
  
  words.forEach(word => {
    const cleanWord = word.replace(/[.,;:!?]/g, '');
    const term = getTermDefinition(cleanWord);
    
    if (term) {
      parts.push({ text: word, isLegalTerm: true, definition: term.plainEnglish });
    } else {
      parts.push({ text: word, isLegalTerm: false });
    }
  });
  
  return parts;
}

export function calculateReadingLevel(text: string): {
  level: string;
  score: number;
  description: string;
  suggestion: string;
} {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const words = text.split(/\s+/);
  const syllables = words.reduce((sum, word) => sum + countSyllables(word), 0);
  
  const avgWordsPerSentence = words.length / sentences.length || 0;
  const avgSyllablesPerWord = syllables / words.length || 0;
  
  // Flesch-Kincaid Grade Level (simplified)
  const gradeLevel = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  const score = Math.max(0, Math.min(100, 100 - (gradeLevel * 5)));
  
  let level: string;
  let description: string;
  let suggestion: string;
  
  if (gradeLevel <= 6) {
    level = "Elementary";
    description = "Easy to understand, like a children's book";
    suggestion = "Perfect for non-lawyers or quick summaries";
  } else if (gradeLevel <= 9) {
    level = "Middle School";
    description = "Clear and accessible, like a newspaper article";
    suggestion = "Good balance of detail and readability";
  } else if (gradeLevel <= 12) {
    level = "High School";
    description = "Standard legal writing, requires some focus";
    suggestion = "Typical for business contracts";
  } else if (gradeLevel <= 16) {
    level = "College";
    description = "Complex legal language, like academic papers";
    suggestion = "Consider simplifying for broader audiences";
  } else {
    level = "Graduate";
    description = "Very complex legalese, like court documents";
    suggestion = "Definitely needs plain English translation";
  }
  
  return { level, score, description, suggestion };
}

function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, '');
  if (word.length <= 3) return 1;
  
  let count = 0;
  const vowels = 'aeiouy';
  let prevVowel = false;
  
  for (const char of word) {
    const isVowel = vowels.includes(char);
    if (isVowel && !prevVowel) count++;
    prevVowel = isVowel;
  }
  
  if (word.endsWith('e')) count--;
  if (count === 0) count = 1;
  
  return count;
}

export function extractKeyPoints(content: string, plainEnglish: string): string[] {
  const points: string[] = [];
  
  // Extract key terms mentioned
  const foundTerms = legalTermsDatabase.filter(t => 
    content.toLowerCase().includes(t.term.toLowerCase())
  );
  
  if (foundTerms.length > 0) {
    points.push(`Contains ${foundTerms.length} important legal terms: ${foundTerms.slice(0, 3).map(t => t.term).join(', ')}`);
  }
  
  // Check for key obligations (shall, must, may not)
  if (content.includes('shall') || content.includes('must')) {
    points.push('Contains mandatory obligations that must be followed');
  }
  
  if (content.includes('may not') || content.includes('shall not')) {
    points.push('Contains restrictions on what you cannot do');
  }
  
  // Check for risk indicators
  if (content.includes('indemnify') || content.includes('liability')) {
    points.push('Involves financial risk or compensation terms');
  }
  
  if (content.includes('terminate') || content.includes('renewal')) {
    points.push('Contains contract duration or termination terms');
  }
  
  if (content.includes('confidential') || content.includes('proprietary')) {
    points.push('Involves protection of sensitive information');
  }
  
  return points.slice(0, 5);
}