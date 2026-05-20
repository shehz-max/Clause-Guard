import { createAdminClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { contractIds } = body;

    if (!contractIds || !Array.isArray(contractIds) || contractIds.length !== 2) {
      return NextResponse.json(
        { error: 'Two contract IDs are required for comparison' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Fetch both contracts with their analyses
    const { data: contracts, error } = await supabase
      .from('documents')
      .select(`
        id,
        filename,
        created_at,
        vendor_name,
        contract_type,
        analyses (
          overall_risk_score,
          risks,
          clause_analyses,
          summary,
          created_at
        )
      `)
      .in('id', contractIds);

    if (error) {
      console.error('Error fetching contracts:', error);
      return NextResponse.json(
        { error: 'Failed to fetch contracts' },
        { status: 500 }
      );
    }

    if (!contracts || contracts.length !== 2) {
      return NextResponse.json(
        { error: 'One or both contracts not found' },
        { status: 404 }
      );
    }

    const [contractA, contractB] = contracts;

    // Generate comparison analysis
    const comparison = {
      contract_a: {
        id: contractA.id,
        filename: contractA.filename,
        risk_score: contractA.analyses?.[0]?.overall_risk_score || 50,
        analysis_date: contractA.analyses?.[0]?.created_at || contractA.created_at,
        vendor_name: contractA.vendor_name,
        contract_type: contractA.contract_type,
        risks: contractA.analyses?.[0]?.risks || [],
        summary: contractA.analyses?.[0]?.summary || ''
      },
      contract_b: {
        id: contractB.id,
        filename: contractB.filename,
        risk_score: contractB.analyses?.[0]?.overall_risk_score || 50,
        analysis_date: contractB.analyses?.[0]?.created_at || contractB.created_at,
        vendor_name: contractB.vendor_name,
        contract_type: contractB.contract_type,
        risks: contractB.analyses?.[0]?.risks || [],
        summary: contractB.analyses?.[0]?.summary || ''
      },
      risk_delta: (contractB.analyses?.[0]?.overall_risk_score || 50) - (contractA.analyses?.[0]?.overall_risk_score || 50),
      trend_indicator: (contractB.analyses?.[0]?.overall_risk_score || 50) > (contractA.analyses?.[0]?.overall_risk_score || 50) 
        ? 'worsening' 
        : (contractB.analyses?.[0]?.overall_risk_score || 50) < (contractA.analyses?.[0]?.overall_risk_score || 50)
        ? 'improving'
        : 'stable'
    };

    return NextResponse.json({ comparison });
  } catch (error: any) {
    console.error('Comparison API error:', error);
    return NextResponse.json(
      { error: 'Failed to compare contracts' },
      { status: 500 }
    );
  }
}