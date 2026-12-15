import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/supabase/types';
import { requireUser, goneResponse } from '@/lib/auth/require-user';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function GET() {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ success: false, error: 'Missing Supabase credentials in environment' }, { status: 500 });
  }

  const supabase = createClient<Database>(supabaseUrl, supabaseKey);

  try {
    const { count: risky_clause_count, error: error1 } = await (supabase
      .from('knowledge_base') as any)
      .select('*', { count: 'exact', head: true })
      .eq('category', 'risky_clause');
      
    const { count: best_practice_count, error: error2 } = await (supabase
      .from('knowledge_base') as any)
      .select('*', { count: 'exact', head: true })
      .eq('category', 'best_practice');

    const { count: glossary_count, error: error3 } = await (supabase
      .from('knowledge_base') as any)
      .select('*', { count: 'exact', head: true })
      .eq('category', 'glossary');

    const { count: template_count, error: error4 } = await (supabase
      .from('knowledge_base') as any)
      .select('*', { count: 'exact', head: true })
      .eq('category', 'template');
      
    if (error1 || error2 || error3 || error4) {
      throw error1 || error2 || error3 || error4;
    }

    return NextResponse.json({
      success: true,
      counts: {
        risky_clauses: risky_clause_count,
        best_practices: best_practice_count,
        glossary: glossary_count,
        templates: template_count,
        total: (risky_clause_count || 0) + (best_practice_count || 0) + (glossary_count || 0) + (template_count || 0)
      }
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Containment (15 Dec 2026): KB wipe+reseed over HTTP is disabled.
// Seeding is an operator task run offline with the unified embedding
// model; it must never be reachable from the public internet.
export async function POST() {
  return goneResponse('Knowledge-base reseeding');
}
