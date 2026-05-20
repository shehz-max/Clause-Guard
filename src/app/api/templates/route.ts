import { NextResponse } from 'next/server';
import { contractTemplates, getTemplateById, getTemplatesByCategory, getTemplatesByIndustry, searchTemplates } from '@/lib/contract-templates';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const category = searchParams.get('category');
    const industry = searchParams.get('industry');
    const query = searchParams.get('q');

    // Get single template by ID
    if (id) {
      const template = getTemplateById(id);
      if (!template) {
        return NextResponse.json({ error: 'Template not found' }, { status: 404 });
      }
      return NextResponse.json({ template });
    }

    // Search templates
    if (query) {
      const templates = searchTemplates(query);
      return NextResponse.json({ templates, total: templates.length });
    }

    // Filter by category
    if (category) {
      const templates = getTemplatesByCategory(category);
      return NextResponse.json({ templates, total: templates.length });
    }

    // Filter by industry
    if (industry) {
      const templates = getTemplatesByIndustry(industry);
      return NextResponse.json({ templates, total: templates.length });
    }

    // Return all templates
    return NextResponse.json({ 
      templates: contractTemplates, 
      total: contractTemplates.length,
      categories: [...new Set(contractTemplates.map(t => t.category))],
      industries: [...new Set(contractTemplates.flatMap(t => t.industry))]
    });
  } catch (error: any) {
    console.error('Templates API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch templates' },
      { status: 500 }
    );
  }
}