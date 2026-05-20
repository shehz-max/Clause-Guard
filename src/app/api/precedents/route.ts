import { NextResponse } from 'next/server';
import { findRelevantPrecedents, legalPrecedentsDatabase, getIndustryBenchmark } from '@/lib/legal-precedents';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const clauseType = searchParams.get('clauseType');
    const riskCategory = searchParams.get('riskCategory');
    const riskLevel = searchParams.get('riskLevel');
    const limit = parseInt(searchParams.get('limit') || '5');

    // If searching by specific clause type
    if (clauseType) {
      const precedents = findRelevantPrecedents(clauseType, riskCategory || undefined, limit);
      return NextResponse.json({ 
        precedents,
        total: precedents.length,
        benchmark: getIndustryBenchmark(clauseType)
      });
    }

    // If filtering by risk level
    if (riskLevel) {
      const filtered = legalPrecedentsDatabase.filter(p => {
        const benchmark = getIndustryBenchmark(p.clause_type);
        return benchmark.risk_level === riskLevel;
      });
      return NextResponse.json({ 
        precedents: filtered,
        total: filtered.length
      });
    }

    // Return all precedents with benchmarks
    return NextResponse.json({ 
      precedents: legalPrecedentsDatabase,
      total: legalPrecedentsDatabase.length
    });
  } catch (error: any) {
    console.error('Precedents API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch precedents' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { clauseTypes, risks } = body;

    // Find precedents for multiple clause types
    const allPrecedents: Record<string, any[]> = {};
    
    if (clauseTypes && Array.isArray(clauseTypes)) {
      for (const clauseType of clauseTypes) {
        allPrecedents[clauseType] = findRelevantPrecedents(clauseType, undefined, 3);
      }
    }

    // If risks provided, find relevant precedents for each
    if (risks && Array.isArray(risks)) {
      for (const risk of risks) {
        const key = risk.clause_type || risk.risk_type || 'unknown';
        allPrecedents[key] = findRelevantPrecedents(key, risk.risk_type, 3);
      }
    }

    return NextResponse.json({ 
      precedents: allPrecedents,
      total: Object.values(allPrecedents).flat().length
    });
  } catch (error: any) {
    console.error('Precedents API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch precedents' },
      { status: 500 }
    );
  }
}