export interface ContractTemplate {
  id: string;
  name: string;
  category: 'nda' | 'dpa' | 'msa' | 'sla' | 'employment' | 'lease' | 'service' | 'licensing';
  description: string;
  full_text: string;
  variables: TemplateVariable[];
  sections: TemplateSection[];
  industry: string[];
  complexity: 'simple' | 'medium' | 'complex';
  estimated_time: string;
  popularity: number;
  last_updated: string;
  tags: string[];
}

export interface TemplateVariable {
  name: string;
  label: string;
  type: 'text' | 'date' | 'select' | 'number' | 'textarea';
  required: boolean;
  default_value?: string;
  options?: string[];
  placeholder?: string;
  description?: string;
}

export interface TemplateSection {
  id: string;
  title: string;
  content: string;
  is_required: boolean;
  can_delete: boolean;
  variables: string[];
}

export const contractTemplates: ContractTemplate[] = [
  {
    id: 'nda-mutual',
    name: 'Mutual Non-Disclosure Agreement',
    category: 'nda',
    description: 'Standard bilateral NDA where both parties share confidential information. Ideal for partnerships, M&A due diligence, and early-stage negotiations.',
    full_text: `MUTUAL NON-DISCLOSURE AGREEMENT

This Mutual Non-Disclosure Agreement ("Agreement") is entered into as of {{effective_date}} ("Effective Date") by and between:

Party A: {{party_a_name}}, a {{party_a_entity_type}} organized under the laws of {{party_a_jurisdiction}}, with its principal place of business at {{party_a_address}} ("Party A").

Party B: {{party_b_name}}, a {{party_b_entity_type}} organized under the laws of {{party_b_jurisdiction}}, with its principal place of business at {{party_b_address}} ("Party B").

1. PURPOSE
The parties wish to explore a potential {{business_purpose}} ("Purpose"). In connection with the Purpose, each party may disclose to the other certain confidential technical and business information that the disclosing party desires the receiving party to treat as confidential.

2. DEFINITION OF CONFIDENTIAL INFORMATION
"Confidential Information" means any data or information that is proprietary to the Disclosing Party and not generally known to the public, whether in tangible or intangible form, whenever and however disclosed, including but not limited to:
(a) Patent and patent applications
(b) Trade secrets, proprietary knowledge, ideas, and processes
(c) Product plans, roadmaps, and strategies
(d) Financial information, costs, profits, sales, marketing, and distribution methods
(e) Business plans and strategies, customer and supplier lists
(f) Algorithms, source code, object code, and documentation
(g) Any other information that a reasonable person would understand to be confidential

3. EXCLUSIONS FROM CONFIDENTIAL INFORMATION
Confidential Information does not include information that:
(a) Is or becomes publicly known through no breach of this Agreement
(b) Was known to the Receiving Party prior to disclosure by the Disclosing Party
(c) Is independently developed by the Receiving Party without use of Confidential Information
(d) Is disclosed by the Receiving Party with the Disclosing Party's prior written approval
(e) Is required to be disclosed by law, regulation, or court order, provided the Receiving Party gives prompt notice

4. TERM
This Agreement shall remain in effect for {{term_years}} years from the Effective Date, unless earlier terminated by either party with {{notice_days}} days written notice.

5. OBLIGATIONS
The Receiving Party shall:
(a) Hold the Confidential Information in strict confidence
(b) Not disclose Confidential Information to any third parties without prior written consent
(c) Use Confidential Information solely for the Purpose
(d) Protect Confidential Information using the same degree of care used to protect its own confidential information, but no less than reasonable care

6. RETURN OF MATERIALS
Upon termination or upon request by the Disclosing Party, the Receiving Party shall promptly return or destroy all Confidential Information and any copies thereof.

7. NO LICENSE
Nothing in this Agreement grants any license or right under any patent, copyright, trademark, or other intellectual property.

8. GOVERNING LAW
This Agreement shall be governed by the laws of {{governing_state}}.

IN WITNESS WHEREOF, the parties have executed this Agreement as of the date first written above.

Party A: {{party_a_name}}
Signature: ___________________
Date: {{party_a_date}}

Party B: {{party_b_name}}
Signature: ___________________
Date: {{party_b_date}}`,
    variables: [
      { name: 'effective_date', label: 'Effective Date', type: 'date', required: true, description: 'Date when the agreement takes effect' },
      { name: 'party_a_name', label: 'Party A Name', type: 'text', required: true, placeholder: 'Company Inc.' },
      { name: 'party_a_entity_type', label: 'Party A Entity Type', type: 'select', required: true, options: ['Delaware corporation', 'California corporation', 'Limited Liability Company', 'Partnership', 'Sole Proprietorship'] },
      { name: 'party_a_jurisdiction', label: 'Party A Jurisdiction', type: 'text', required: true, placeholder: 'Delaware' },
      { name: 'party_a_address', label: 'Party A Address', type: 'textarea', required: true },
      { name: 'party_b_name', label: 'Party B Name', type: 'text', required: true, placeholder: 'Client LLC' },
      { name: 'party_b_entity_type', label: 'Party B Entity Type', type: 'select', required: true, options: ['Delaware corporation', 'California corporation', 'Limited Liability Company', 'Partnership', 'Sole Proprietorship'] },
      { name: 'party_b_jurisdiction', label: 'Party B Jurisdiction', type: 'text', required: true, placeholder: 'California' },
      { name: 'party_b_address', label: 'Party B Address', type: 'textarea', required: true },
      { name: 'business_purpose', label: 'Business Purpose', type: 'textarea', required: true, placeholder: 'potential business partnership' },
      { name: 'term_years', label: 'Term (Years)', type: 'select', required: true, options: ['1', '2', '3', '5'], default_value: '2' },
      { name: 'notice_days', label: 'Notice Period (Days)', type: 'select', required: true, options: ['15', '30', '60', '90'], default_value: '30' },
      { name: 'governing_state', label: 'Governing State', type: 'select', required: true, options: ['California', 'Delaware', 'New York', 'Texas', 'Florida'] },
    ],
    sections: [
      { id: 'purpose', title: 'Purpose', content: 'Defines why the NDA is being signed', is_required: true, can_delete: false, variables: ['business_purpose'] },
      { id: 'definition', title: 'Definition of Confidential Information', content: 'What constitutes confidential information', is_required: true, can_delete: false, variables: [] },
      { id: 'exclusions', title: 'Exclusions', content: 'What is NOT considered confidential', is_required: true, can_delete: false, variables: [] },
      { id: 'term', title: 'Term', content: 'Duration of the agreement', is_required: true, can_delete: false, variables: ['term_years'] },
      { id: 'obligations', title: 'Obligations', content: 'Duties of receiving party', is_required: true, can_delete: false, variables: ['notice_days'] },
      { id: 'return', title: 'Return of Materials', content: 'What happens when agreement ends', is_required: true, can_delete: false, variables: [] },
      { id: 'governing_law', title: 'Governing Law', content: 'Jurisdiction for disputes', is_required: true, can_delete: false, variables: ['governing_state'] },
    ],
    industry: ['Technology', 'Finance', 'Healthcare', 'Legal', 'Consulting'],
    complexity: 'simple',
    estimated_time: '15 minutes',
    popularity: 95,
    last_updated: '2024-01-15',
    tags: ['bilateral', 'standard', 'partnership', 'M&A']
  },
  {
    id: 'nda-one-way',
    name: 'One-Way Non-Disclosure Agreement',
    category: 'nda',
    description: 'Unilateral NDA where only one party discloses confidential information. Used when presenting ideas to potential investors or partners who won\'t share their information.',
    full_text: `ONE-WAY NON-DISCLOSURE AGREEMENT

This One-Way Non-Disclosure Agreement ("Agreement") is entered into as of {{effective_date}} ("Effective Date") by and between:

Disclosing Party: {{disclosing_name}}, a {{disclosing_entity_type}} organized under the laws of {{disclosing_jurisdiction}}, with its principal place of business at {{disclosing_address}}.

Receiving Party: {{receiving_name}}, a {{receiving_entity_type}} organized under the laws of {{receiving_jurisdiction}}, with its principal place of business at {{receiving_address}}.

1. PURPOSE
The Disclosing Party wishes to disclose certain confidential information to the Receiving Party for the purpose of {{purpose_description}}.

2. CONFIDENTIAL INFORMATION
"Confidential Information" means any and all information or data, in any form, that is disclosed by the Disclosing Party to the Receiving Party, including but not limited to: trade secrets, inventions, ideas, processes, formulas, source code, product plans, customer lists, business strategies, and financial information.

3. OBLIGATIONS OF RECEIVING PARTY
The Receiving Party agrees to:
(a) Hold all Confidential Information in strict confidence
(b) Not disclose Confidential Information to any third party without prior written consent
(c) Use Confidential Information solely for the Purpose stated above
(d) Protect Confidential Information with at least the same degree of care as it protects its own confidential information

4. TERM
This Agreement shall remain in effect for {{term_years}} years from the Effective Date.

5. RETURN OF INFORMATION
Upon request or termination, the Receiving Party shall return or destroy all Confidential Information.

6. NO WARRANTY
The Disclosing Party makes no representations that the Confidential Information is accurate or complete.

7. GOVERNING LAW
This Agreement shall be governed by the laws of {{governing_state}}.

DISCLOSING PARTY: {{disclosing_name}}
Signature: ___________________
Date: ____________

RECEIVING PARTY: {{receiving_name}}
Signature: ___________________
Date: ____________`,
    variables: [
      { name: 'effective_date', label: 'Effective Date', type: 'date', required: true },
      { name: 'disclosing_name', label: 'Disclosing Party Name', type: 'text', required: true },
      { name: 'disclosing_entity_type', label: 'Disclosing Party Entity Type', type: 'select', required: true, options: ['Corporation', 'LLC', 'Partnership', 'Individual'] },
      { name: 'disclosing_jurisdiction', label: 'Disclosing Party State', type: 'text', required: true },
      { name: 'disclosing_address', label: 'Disclosing Party Address', type: 'textarea', required: true },
      { name: 'receiving_name', label: 'Receiving Party Name', type: 'text', required: true },
      { name: 'receiving_entity_type', label: 'Receiving Party Entity Type', type: 'select', required: true, options: ['Corporation', 'LLC', 'Partnership', 'Individual'] },
      { name: 'receiving_jurisdiction', label: 'Receiving Party State', type: 'text', required: true },
      { name: 'receiving_address', label: 'Receiving Party Address', type: 'textarea', required: true },
      { name: 'purpose_description', label: 'Purpose of Disclosure', type: 'textarea', required: true },
      { name: 'term_years', label: 'Term (Years)', type: 'select', required: true, options: ['1', '2', '3', '5'], default_value: '2' },
      { name: 'governing_state', label: 'Governing State', type: 'select', required: true, options: ['California', 'Delaware', 'New York', 'Texas'], default_value: 'Delaware' },
    ],
    sections: [
      { id: 'purpose', title: 'Purpose', content: 'Why the information is being shared', is_required: true, can_delete: false, variables: ['purpose_description'] },
      { id: 'confidential', title: 'Confidential Information', content: 'What is being protected', is_required: true, can_delete: false, variables: [] },
      { id: 'obligations', title: 'Obligations', content: 'What the receiver must do', is_required: true, can_delete: false, variables: [] },
      { id: 'term', title: 'Term', content: 'How long protection lasts', is_required: true, can_delete: false, variables: ['term_years'] },
    ],
    industry: ['Technology', 'Venture Capital', 'Startups', 'Real Estate'],
    complexity: 'simple',
    estimated_time: '10 minutes',
    popularity: 88,
    last_updated: '2024-01-15',
    tags: ['unilateral', 'investor', 'presentation']
  },
  {
    id: 'dpa-gdpr',
    name: 'Data Processing Agreement (GDPR)',
    category: 'dpa',
    description: 'Comprehensive DPA compliant with GDPR requirements. Includes standard contractual clauses for processing personal data of EU citizens.',
    full_text: `DATA PROCESSING AGREEMENT

This Data Processing Agreement ("Agreement") is entered into as of {{effective_date}} between:

Controller: {{controller_name}} ("Controller")
Processor: {{processor_name}} ("Processor")

1. DEFINITIONS
"Personal Data" means any information relating to an identified or identifiable natural person.
"Processing" means any operation performed on Personal Data.
"Data Subject" means an identified or identifiable natural person.
"Sub-processor" means any processor engaged by the Processor.

2. SUBJECT MATTER AND DURATION
This Agreement relates to the processing of Personal Data for the purpose of {{processing_purpose}}. The agreement shall remain in effect for {{term_years}} years.

3. NATURE AND PURPOSE OF PROCESSING
The Processor shall process Personal Data for the following purposes:
(a) {{purpose_1}}
(b) {{purpose_2}}
(c) {{purpose_3}}

4. TYPES OF PERSONAL DATA
The following types of Personal Data will be processed:
- {{data_types}}

5. CATEGORIES OF DATA SUBJECTS
{{data_subjects}}

6. OBLIGATIONS OF THE PROCESSOR
The Processor shall:
(a) Process Personal Data only on documented instructions from the Controller
(b) Ensure confidentiality of personnel authorized to process Personal Data
(c) Implement appropriate technical and organizational security measures
(d) Not engage another processor without prior specific written authorization
(e) Assist the Controller in ensuring compliance with GDPR obligations
(f) Delete or return all Personal Data upon termination
(g) Make available all information necessary to demonstrate compliance

7. SECURITY MEASURES
The Processor shall implement appropriate security measures including:
- Pseudonymization and encryption
- Ability to ensure confidentiality, integrity, availability
- Ability to restore availability and access to Personal Data
- Regular testing of security measures

8. SUB-PROCESSORS
The Processor shall not engage sub-processors without the Controller's prior written consent. The Processor shall impose data protection obligations on sub-processors equivalent to those in this Agreement.

9. DATA SUBJECT RIGHTS
The Processor shall assist the Controller in responding to requests from Data Subjects exercising their rights under GDPR.

10. BREACH NOTIFICATION
The Processor shall notify the Controller without undue delay of any Personal Data breach, and provide information to enable the Controller to meet its obligations.

11. GOVERNING LAW
This Agreement shall be governed by the laws of {{governing_state}}.

CONTROLLER: {{controller_name}}
Signature: ___________________
Date: ____________

PROCESSOR: {{processor_name}}
Signature: ___________________
Date: ____________`,
    variables: [
      { name: 'effective_date', label: 'Effective Date', type: 'date', required: true },
      { name: 'controller_name', label: 'Controller Name', type: 'text', required: true },
      { name: 'processor_name', label: 'Processor Name', type: 'text', required: true },
      { name: 'processing_purpose', label: 'Processing Purpose', type: 'textarea', required: true },
      { name: 'term_years', label: 'Term (Years)', type: 'select', required: true, options: ['1', '2', '3', '5'], default_value: '3' },
      { name: 'purpose_1', label: 'Processing Purpose 1', type: 'text', required: true },
      { name: 'purpose_2', label: 'Processing Purpose 2', type: 'text', required: false },
      { name: 'purpose_3', label: 'Processing Purpose 3', type: 'text', required: false },
      { name: 'data_types', label: 'Types of Personal Data', type: 'textarea', required: true, placeholder: 'Names, email addresses, IP addresses, etc.' },
      { name: 'data_subjects', label: 'Categories of Data Subjects', type: 'textarea', required: true, placeholder: 'Customers, employees, contractors, etc.' },
      { name: 'governing_state', label: 'Governing State/Jurisdiction', type: 'text', required: true },
    ],
    sections: [
      { id: 'definitions', title: 'Definitions', content: 'Key terms used in the agreement', is_required: true, can_delete: false, variables: [] },
      { id: 'scope', title: 'Scope and Duration', content: 'What data is processed and for how long', is_required: true, can_delete: false, variables: ['processing_purpose', 'term_years'] },
      { id: 'purposes', title: 'Processing Purposes', content: 'Why data is being processed', is_required: true, can_delete: false, variables: ['purpose_1', 'purpose_2', 'purpose_3'] },
      { id: 'data_types', title: 'Data Types', content: 'Categories of personal data', is_required: true, can_delete: false, variables: ['data_types'] },
      { id: 'obligations', title: 'Processor Obligations', content: 'Duties of the data processor', is_required: true, can_delete: false, variables: [] },
      { id: 'security', title: 'Security Measures', content: 'Technical and organizational safeguards', is_required: true, can_delete: false, variables: [] },
      { id: 'subprocessors', title: 'Sub-processors', content: 'Third-party data processors', is_required: true, can_delete: false, variables: [] },
      { id: 'breach', title: 'Breach Notification', content: 'What happens if there\'s a data breach', is_required: true, can_delete: false, variables: [] },
    ],
    industry: ['Technology', 'Healthcare', 'Finance', 'E-commerce', 'SaaS'],
    complexity: 'complex',
    estimated_time: '30 minutes',
    popularity: 82,
    last_updated: '2024-01-15',
    tags: ['GDPR', 'privacy', 'EU', 'data protection']
  },
  {
    id: 'msa-standard',
    name: 'Master Service Agreement',
    category: 'msa',
    description: 'Comprehensive MSA for ongoing service relationships. Covers scope of services, payment terms, IP ownership, liability, and termination provisions.',
    full_text: `MASTER SERVICE AGREEMENT

This Master Service Agreement ("Agreement") is entered into as of {{effective_date}} by and between:

Client: {{client_name}} ("Client")
Service Provider: {{provider_name}} ("Provider")

1. ENGAGEMENT
Client engages Provider to perform services as described in Statements of Work ("SOW") executed under this Agreement.

2. SERVICES
Provider shall provide the following services:
(a) {{service_description_1}}
(b) {{service_description_2}}
(c) Additional services as agreed in subsequent SOWs

3. COMPENSATION
Client shall pay Provider as follows:
- Base Fee: {{base_fee}} per {{billing_period}}
- Payment Terms: Net {{payment_days}} days
- Late Payment Interest: {{late_interest}}% per month

4. INTELLECTUAL PROPERTY
(a) Pre-existing IP: Each party retains ownership of their pre-existing intellectual property
(b) Work Product: IP created specifically for Client under this Agreement shall be owned by {{ip_ownership}}
(c) Deliverables: Upon full payment, deliverables become property of Client

5. CONFIDENTIALITY
Each party agrees to maintain the confidentiality of the other party's proprietary information for {{confidentiality_term}} years.

6. REPRESENTATIONS AND WARRANTIES
Provider represents that:
(a) Services will be performed in a professional and workmanlike manner
(b) Provider has the necessary expertise and resources
(c) Services do not infringe any third-party intellectual property rights

7. LIMITATION OF LIABILITY
(a) Neither party shall be liable for indirect, incidental, or consequential damages
(b) Provider's total liability shall not exceed {{liability_cap}}
(c) These limitations shall not apply to breaches of confidentiality or gross negligence

8. INDEMNIFICATION
Each party shall indemnify the other against losses arising from:
(a) Breach of this Agreement
(b) Negligence or willful misconduct
(c) Infringement of third-party rights

9. TERM AND TERMINATION
(a) This Agreement shall remain in effect for {{initial_term}} months
(b) Either party may terminate with {{notice_days}} days written notice
(c) Client may terminate for cause immediately upon material breach

10. GOVERNING LAW
This Agreement shall be governed by the laws of {{governing_state}}.

CLIENT: {{client_name}}
Signature: ___________________
Date: ____________

PROVIDER: {{provider_name}}
Signature: ___________________
Date: ____________`,
    variables: [
      { name: 'effective_date', label: 'Effective Date', type: 'date', required: true },
      { name: 'client_name', label: 'Client Name', type: 'text', required: true },
      { name: 'provider_name', label: 'Provider Name', type: 'text', required: true },
      { name: 'service_description_1', label: 'Primary Service Description', type: 'textarea', required: true },
      { name: 'service_description_2', label: 'Secondary Service Description', type: 'textarea', required: false },
      { name: 'base_fee', label: 'Base Fee Amount', type: 'text', required: true, placeholder: '$5,000' },
      { name: 'billing_period', label: 'Billing Period', type: 'select', required: true, options: ['month', 'quarter', 'year'] },
      { name: 'payment_days', label: 'Payment Terms (Days)', type: 'select', required: true, options: ['15', '30', '45', '60'], default_value: '30' },
      { name: 'late_interest', label: 'Late Payment Interest (%)', type: 'text', required: true, default_value: '1.5' },
      { name: 'ip_ownership', label: 'IP Ownership', type: 'select', required: true, options: ['Client', 'Provider', 'Joint'] },
      { name: 'confidentiality_term', label: 'Confidentiality Term (Years)', type: 'select', required: true, options: ['2', '3', '5', '10'], default_value: '3' },
      { name: 'liability_cap', label: 'Liability Cap', type: 'text', required: true, placeholder: '12 months of fees' },
      { name: 'initial_term', label: 'Initial Term (Months)', type: 'select', required: true, options: ['12', '24', '36'], default_value: '12' },
      { name: 'notice_days', label: 'Termination Notice (Days)', type: 'select', required: true, options: ['30', '60', '90'], default_value: '30' },
      { name: 'governing_state', label: 'Governing State', type: 'select', required: true, options: ['California', 'Delaware', 'New York', 'Texas'] },
    ],
    sections: [
      { id: 'engagement', title: 'Engagement', content: 'Scope of the agreement', is_required: true, can_delete: false, variables: [] },
      { id: 'services', title: 'Services', content: 'What services will be provided', is_required: true, can_delete: false, variables: ['service_description_1', 'service_description_2'] },
      { id: 'compensation', title: 'Compensation', content: 'Payment terms and fees', is_required: true, can_delete: false, variables: ['base_fee', 'billing_period', 'payment_days', 'late_interest'] },
      { id: 'ip', title: 'Intellectual Property', content: 'Who owns what IP', is_required: true, can_delete: false, variables: ['ip_ownership'] },
      { id: 'confidentiality', title: 'Confidentiality', content: 'NDAs for shared information', is_required: true, can_delete: false, variables: ['confidentiality_term'] },
      { id: 'warranties', title: 'Representations & Warranties', content: 'Promises about services', is_required: true, can_delete: false, variables: [] },
      { id: 'liability', title: 'Limitation of Liability', content: 'Caps on damages', is_required: true, can_delete: false, variables: ['liability_cap'] },
      { id: 'indemnification', title: 'Indemnification', content: 'Who pays for what', is_required: true, can_delete: false, variables: [] },
      { id: 'termination', title: 'Term & Termination', content: 'How long and how to end', is_required: true, can_delete: false, variables: ['initial_term', 'notice_days'] },
    ],
    industry: ['Technology', 'Consulting', 'Marketing', 'Legal', 'Finance'],
    complexity: 'complex',
    estimated_time: '45 minutes',
    popularity: 91,
    last_updated: '2024-01-15',
    tags: ['services', 'ongoing', 'enterprise']
  },
  {
    id: 'sla-standard',
    name: 'Software License Agreement',
    category: 'licensing',
    description: 'Standard software license agreement covering usage rights, restrictions, support, and maintenance. Suitable for SaaS and traditional software licensing.',
    full_text: `SOFTWARE LICENSE AGREEMENT

This Software License Agreement ("Agreement") is entered into as of {{effective_date}} between:

Licensor: {{licensor_name}} ("Licensor")
Licensee: {{licensee_name}} ("Licensee")

1. GRANT OF LICENSE
Subject to the terms of this Agreement, Licensor grants Licensee a:
(a) Non-exclusive, non-transferable license to use {{software_name}}
(b) {{license_type}} license for {{number_of_users}} users
(c) Term: {{license_term}} from the Effective Date

2. SCOPE OF USE
Licensee may use the Software for:
(a) {{permitted_use_1}}
(b) {{permitted_use_2}}
Licensee may NOT:
- Copy, modify, or distribute the Software
- Reverse engineer or decompile the Software
- Sublicense or transfer the license
- Use for competitive analysis

3. FEES AND PAYMENT
(a) License Fee: {{license_fee}} due upon signing
(b) Support Fee: {{support_fee}} per {{support_period}}
(c) Payment Terms: Net {{payment_days}} days

4. SUPPORT AND MAINTENANCE
Licensor shall provide:
(a) Email and phone support: {{support_hours}}
(b) Response time: {{response_time}}
(c) Updates and upgrades: {{update_policy}}

5. WARRANTIES
Licensor warrants that:
(a) Software will perform substantially as described
(b) Licensor has authority to grant the license
(c) Software does not infringe third-party IP rights

6. LIMITATION OF LIABILITY
(a) Licensor's total liability is limited to fees paid in the last 12 months
(b) Licensor is not liable for indirect or consequential damages

7. TERMINATION
(a) Licensee may terminate with {{notice_days}} days notice
(b) Licensor may terminate immediately for breach
(c) Upon termination, license rights cease and software must be destroyed

8. INTELLECTUAL PROPERTY
(a) Licensor retains all rights to the Software
(b) Licensee may not claim ownership
(c) Licensee grants Licensor right to use feedback for improvements

9. GOVERNING LAW
This Agreement shall be governed by the laws of {{governing_state}}.

LICENSOR: {{licensor_name}}
Signature: ___________________
Date: ____________

LICENSEE: {{licensee_name}}
Signature: ___________________
Date: ____________`,
    variables: [
      { name: 'effective_date', label: 'Effective Date', type: 'date', required: true },
      { name: 'licensor_name', label: 'Licensor Name', type: 'text', required: true },
      { name: 'licensee_name', label: 'Licensee Name', type: 'text', required: true },
      { name: 'software_name', label: 'Software Name', type: 'text', required: true },
      { name: 'license_type', label: 'License Type', type: 'select', required: true, options: ['Subscription', 'Perpetual', 'Enterprise', 'Site'] },
      { name: 'number_of_users', label: 'Number of Users', type: 'text', required: true, placeholder: '10' },
      { name: 'license_term', label: 'License Term', type: 'select', required: true, options: ['1 year', '2 years', '3 years', 'Perpetual'] },
      { name: 'permitted_use_1', label: 'Permitted Use 1', type: 'textarea', required: true },
      { name: 'permitted_use_2', label: 'Permitted Use 2', type: 'textarea', required: false },
      { name: 'license_fee', label: 'License Fee', type: 'text', required: true },
      { name: 'support_fee', label: 'Support Fee', type: 'text', required: false },
      { name: 'support_period', label: 'Support Billing Period', type: 'select', required: false, options: ['month', 'year'] },
      { name: 'payment_days', label: 'Payment Terms (Days)', type: 'select', required: true, options: ['15', '30', '45'] },
      { name: 'support_hours', label: 'Support Availability', type: 'select', required: true, options: ['Business hours (9-5)', '24/5', '24/7'] },
      { name: 'response_time', label: 'Response Time', type: 'select', required: true, options: ['4 hours', '8 hours', '24 hours', '48 hours'] },
      { name: 'update_policy', label: 'Update Policy', type: 'select', required: true, options: ['All updates included', 'Major updates only', 'No updates'] },
      { name: 'notice_days', label: 'Notice Period (Days)', type: 'select', required: true, options: ['30', '60', '90'] },
      { name: 'governing_state', label: 'Governing State', type: 'select', required: true, options: ['California', 'Delaware', 'New York'] },
    ],
    sections: [
      { id: 'grant', title: 'Grant of License', content: 'What rights are being given', is_required: true, can_delete: false, variables: ['license_type', 'number_of_users', 'license_term'] },
      { id: 'scope', title: 'Scope of Use', content: 'What you can and cannot do', is_required: true, can_delete: false, variables: ['permitted_use_1', 'permitted_use_2'] },
      { id: 'fees', title: 'Fees and Payment', content: 'How much and when to pay', is_required: true, can_delete: false, variables: ['license_fee', 'support_fee', 'payment_days'] },
      { id: 'support', title: 'Support & Maintenance', content: 'Help and updates', is_required: true, can_delete: false, variables: ['support_hours', 'response_time', 'update_policy'] },
      { id: 'warranties', title: 'Warranties', content: 'Promises about the software', is_required: true, can_delete: false, variables: [] },
      { id: 'liability', title: 'Limitation of Liability', content: 'Who pays for what goes wrong', is_required: true, can_delete: false, variables: [] },
      { id: 'termination', title: 'Termination', content: 'How to end the agreement', is_required: true, can_delete: false, variables: ['notice_days'] },
      { id: 'ip', title: 'Intellectual Property', content: 'Who owns the software', is_required: true, can_delete: false, variables: [] },
    ],
    industry: ['Technology', 'SaaS', 'Enterprise Software'],
    complexity: 'medium',
    estimated_time: '25 minutes',
    popularity: 85,
    last_updated: '2024-01-15',
    tags: ['software', 'license', 'SaaS', 'subscription']
  },
  {
    id: 'employment-standard',
    name: 'Employment Agreement',
    category: 'employment',
    description: 'Standard employment contract covering role, compensation, benefits, confidentiality, and termination provisions for full-time employees.',
    full_text: `EMPLOYMENT AGREEMENT

This Employment Agreement ("Agreement") is entered into as of {{start_date}} between:

Employer: {{employer_name}}
Employee: {{employee_name}}, residing at {{employee_address}}

1. POSITION AND DUTIES
(a) Title: {{job_title}}
(b) Department: {{department}}
(c) Supervisor: {{supervisor_name}}
(d) Start Date: {{start_date}}
(e) Location: {{work_location}}

Employee agrees to devote full business time to the Employer and perform duties as assigned.

2. COMPENSATION
(a) Base Salary: {{annual_salary}} per year, paid {{pay_frequency}}
(b) Bonus: Eligible for annual bonus up to {{bonus_percentage}}% of base salary
(c) Equity: {{equity_grant}} stock options, subject to vesting schedule

3. BENEFITS
Employee is entitled to:
(a) {{pto_days}} days of paid time off per year
(b) Health insurance coverage as per company policy
(c) 401(k) with {{401k_match}}% employer match
(d) Other benefits as outlined in the employee handbook

4. CONFIDENTIALITY
Employee agrees to:
(a) Keep confidential all proprietary information
(b) Not disclose trade secrets, business strategies, or customer information
(c) Return all company property upon termination
(d) This obligation survives termination for {{confidentiality_years}} years

5. NON-COMPETE
For {{non_compete_months}} months after termination, Employee shall not:
(a) Work for a competitor in the same market
(b) Solicit company customers or employees
(c) This restriction applies within {{non_compete_radius}} miles

6. INTELLECTUAL PROPERTY
(a) All work created during employment belongs to Employer
(b) Employee assigns all rights to inventions to Employer
(c) Employee must disclose all inventions to HR

7. TERMINATION
(a) Either party may terminate with {{notice_period}} weeks written notice
(b) Employer may terminate immediately for cause
(c) Upon termination, Employee is entitled to {{severance_weeks}} weeks of severance

8. GOVERNING LAW
This Agreement shall be governed by the laws of {{governing_state}}.

EMPLOYER: {{employer_name}}
Signature: ___________________
Date: ____________

EMPLOYEE: {{employee_name}}
Signature: ___________________
Date: ____________`,
    variables: [
      { name: 'start_date', label: 'Start Date', type: 'date', required: true },
      { name: 'employer_name', label: 'Employer Name', type: 'text', required: true },
      { name: 'employee_name', label: 'Employee Name', type: 'text', required: true },
      { name: 'employee_address', label: 'Employee Address', type: 'textarea', required: true },
      { name: 'job_title', label: 'Job Title', type: 'text', required: true },
      { name: 'department', label: 'Department', type: 'text', required: true },
      { name: 'supervisor_name', label: 'Supervisor', type: 'text', required: true },
      { name: 'work_location', label: 'Work Location', type: 'select', required: true, options: ['Office', 'Remote', 'Hybrid', 'On-site'] },
      { name: 'annual_salary', label: 'Annual Salary', type: 'text', required: true },
      { name: 'pay_frequency', label: 'Pay Frequency', type: 'select', required: true, options: ['bi-weekly', 'semi-monthly', 'monthly'] },
      { name: 'bonus_percentage', label: 'Target Bonus (%)', type: 'text', required: false, default_value: '10' },
      { name: 'equity_grant', label: 'Equity Grant', type: 'text', required: false, placeholder: '10,000 options' },
      { name: 'pto_days', label: 'PTO Days', type: 'text', required: true, default_value: '15' },
      { name: '401k_match', label: '401(k) Match (%)', type: 'text', required: true, default_value: '4' },
      { name: 'confidentiality_years', label: 'Confidentiality Term (Years)', type: 'select', required: true, options: ['2', '3', '5'], default_value: '3' },
      { name: 'non_compete_months', label: 'Non-Compete Period (Months)', type: 'select', required: true, options: ['3', '6', '12', '18'] },
      { name: 'non_compete_radius', label: 'Non-Compete Radius (Miles)', type: 'text', required: true, default_value: '50' },
      { name: 'notice_period', label: 'Notice Period (Weeks)', type: 'select', required: true, options: ['1', '2', '4'] },
      { name: 'severance_weeks', label: 'Severance (Weeks)', type: 'select', required: true, options: ['0', '2', '4', '8'] },
      { name: 'governing_state', label: 'Governing State', type: 'select', required: true, options: ['California', 'New York', 'Texas', 'Florida'] },
    ],
    sections: [
      { id: 'position', title: 'Position and Duties', content: 'Role and responsibilities', is_required: true, can_delete: false, variables: ['job_title', 'department', 'work_location'] },
      { id: 'compensation', title: 'Compensation', content: 'Salary and bonus', is_required: true, can_delete: false, variables: ['annual_salary', 'bonus_percentage', 'equity_grant'] },
      { id: 'benefits', title: 'Benefits', content: 'PTO, insurance, retirement', is_required: true, can_delete: false, variables: ['pto_days', '401k_match'] },
      { id: 'confidentiality', title: 'Confidentiality', content: 'Trade secrets and NDA', is_required: true, can_delete: false, variables: ['confidentiality_years'] },
      { id: 'non-compete', title: 'Non-Compete', content: 'Restrictions after leaving', is_required: true, can_delete: false, variables: ['non_compete_months', 'non_compete_radius'] },
      { id: 'ip', title: 'Intellectual Property', content: 'Who owns work product', is_required: true, can_delete: false, variables: [] },
      { id: 'termination', title: 'Termination', content: 'How to end employment', is_required: true, can_delete: false, variables: ['notice_period', 'severance_weeks'] },
    ],
    industry: ['Technology', 'Finance', 'Healthcare', 'General'],
    complexity: 'medium',
    estimated_time: '20 minutes',
    popularity: 78,
    last_updated: '2024-01-15',
    tags: ['employment', 'full-time', 'compensation']
  }
];

export function getTemplateById(id: string): ContractTemplate | undefined {
  return contractTemplates.find(t => t.id === id);
}

export function getTemplatesByCategory(category: string): ContractTemplate[] {
  return contractTemplates.filter(t => t.category === category);
}

export function getTemplatesByIndustry(industry: string): ContractTemplate[] {
  return contractTemplates.filter(t => t.industry.includes(industry));
}

export function searchTemplates(query: string): ContractTemplate[] {
  const lowerQuery = query.toLowerCase();
  return contractTemplates.filter(t => 
    t.name.toLowerCase().includes(lowerQuery) ||
    t.description.toLowerCase().includes(lowerQuery) ||
    t.tags.some(tag => tag.includes(lowerQuery)) ||
    t.category.includes(lowerQuery)
  );
}

export function fillTemplate(template: ContractTemplate, values: Record<string, string>): string {
  let filledText = template.full_text;
  
  for (const [key, value] of Object.entries(values)) {
    const placeholder = `{{${key}}}`;
    filledText = filledText.split(placeholder).join(value || placeholder);
  }
  
  return filledText;
}

export function getMissingVariables(template: ContractTemplate, values: Record<string, string>): string[] {
  return template.variables
    .filter(v => v.required && !values[v.name])
    .map(v => v.label);
}