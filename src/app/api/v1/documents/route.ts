import { createAdminClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const documentId = searchParams.get('documentId');
    const apiKey = req.headers.get('x-api-key');

    if (!apiKey) {
      return NextResponse.json({ error: 'API key required' }, { status: 401 });
    }

    // Validate API key
    const supabase = createAdminClient();
    const { data: apiKeyData } = await supabase
      .from('api_keys')
      .select('*')
      .eq('key', apiKey)
      .single();

    if (!apiKeyData) {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }

    if (documentId) {
      // Get single document
      const { data: document, error } = await supabase
        .from('documents')
        .select('*, analyses(*), chunks(*)')
        .eq('id', documentId)
        .single();

      if (error || !document) {
        return NextResponse.json({ error: 'Document not found' }, { status: 404 });
      }

      return NextResponse.json({ document });
    }

    // List all documents for this user
    const { data: documents, error } = await supabase
      .from('documents')
      .select('id, filename, status, created_at, analyses(overall_risk_score)')
      .eq('user_id', apiKeyData.user_id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch documents' }, { status: 500 });
    }

    return NextResponse.json({ documents, total: documents?.length || 0 });
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, documentId, ...params } = body;
    const apiKey = req.headers.get('x-api-key');

    if (!apiKey) {
      return NextResponse.json({ error: 'API key required' }, { status: 401 });
    }

    const supabase = createAdminClient();

    // Validate API key
    const { data: apiKeyData } = await supabase
      .from('api_keys')
      .select('*')
      .eq('key', apiKey)
      .single();

    if (!apiKeyData) {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }

    switch (action) {
      case 'analyze':
        // Trigger analysis for a document
        const { data: uploadResult } = await supabase
          .storage
          .from('documents')
          .upload(`${apiKeyData.user_id}/${Date.now()}-${params.filename}`, params.file, {
            contentType: 'application/pdf'
          });

        return NextResponse.json({ 
          success: true, 
          message: 'Document uploaded. Analysis will begin shortly.',
          documentId: uploadResult?.path 
        });

      case 'chat':
        // Send chat message
        const { data: chatResult, error: chatError } = await supabase
          .from('chat_messages')
          .insert({
            document_id: documentId,
            role: 'user',
            content: params.message
          });

        if (chatError) {
          return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
        }

        return NextResponse.json({ success: true, messageId: null });

      case 'compare':
        // Compare two documents
        const { data: compareResult } = await supabase
          .from('documents')
          .select('*, analyses(*)')
          .in('id', [documentId, params.compareDocumentId]);

        return NextResponse.json({ comparison: compareResult });

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const documentId = searchParams.get('documentId');
    const apiKey = req.headers.get('x-api-key');

    if (!apiKey) {
      return NextResponse.json({ error: 'API key required' }, { status: 401 });
    }

    const supabase = createAdminClient();

    // Validate API key and ownership
    const { data: apiKeyData } = await supabase
      .from('api_keys')
      .select('*')
      .eq('key', apiKey)
      .single();

    if (!apiKeyData) {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }

    if (!documentId) {
      return NextResponse.json({ error: 'Document ID required' }, { status: 400 });
    }

    // Delete document
    const { error } = await supabase
      .from('documents')
      .delete()
      .eq('id', documentId)
      .eq('user_id', apiKeyData.user_id);

    if (error) {
      return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Document deleted' });
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}