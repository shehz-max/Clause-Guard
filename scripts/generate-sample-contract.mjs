// Regenerates Sample_Contract.pdf (demo/test fixture) with jsPDF.
import { jsPDF } from 'jspdf';
import { writeFileSync } from 'node:fs';

const doc = new jsPDF({ unit: 'pt', format: 'a4' });
const lines = [
  ['NON-DISCLOSURE AGREEMENT', 16, true],
  ['', 11, false],
  ['This Non-Disclosure Agreement (the "Agreement") is entered into by and between', 11, false],
  ['ClauseGuard Inc. ("Disclosing Party") and the User ("Receiving Party").', 11, false],
  ['', 11, false],
  ['1. Confidentiality obligations', 12, true],
  ['The Receiving Party shall hold all Confidential Information in strict confidence and shall not', 11, false],
  ['disclose any such information to any third party. The Receiving Party agrees to use highest', 11, false],
  ['possible standard of care in protecting the Disclosing Party\'s information.', 11, false],
  ['', 11, false],
  ['2. Unlimited Liability', 12, true],
  ['The Receiving Party bears unlimited liability for any leak, breach, or transmission of data.', 11, false],
  ['The liability cap is expressly removed from this agreement. Termination does not forgive', 11, false],
  ['liability debts.', 11, false],
  ['', 11, false],
  ['3. Termination with Notice', 12, true],
  ['Either party may terminate this agreement with a 30-day written notice. However, clauses', 11, false],
  ['pertaining to intellectual property, liability, and indemnity shall survive the termination', 11, false],
  ['indefinitely.', 11, false],
];
let y = 72;
for (const [text, size, bold] of lines) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  if (text) doc.text(text, 56, y);
  y += size + 8;
}
writeFileSync(new URL('../Sample_Contract.pdf', import.meta.url), Buffer.from(doc.output('arraybuffer')));
console.log('Sample_Contract.pdf regenerated');
