import test from 'node:test';
import assert from 'node:assert/strict';
import { officeProfile, createOfficeTask, officeEvent, evaluateOfficeEvent } from '../js/office.js';
test('admin role has office administration jobdesk and measurable KPIs',()=>{const p=officeProfile('admin-staff');assert.match(p.department,/Administration/);assert.ok(p.jobdesk.some(x=>/notulen/i.test(x)));assert.ok(p.kpis.includes('Akurasi dokumen'));});
test('accounting role includes invoice and reconciliation workflow',()=>{const p=officeProfile('accounting-staff');assert.ok(p.tasks.some(x=>/invoice/i.test(x.title)));assert.ok(p.tasks.some(x=>/rekonsiliasi/i.test(x.title)));});
test('marketing and creative roles have different real deliverables',()=>{const m=createOfficeTask('digital-marketer',0),c=createOfficeTask('content-creator',0);assert.match(m.deliverable,/Campaign brief/);assert.match(c.deliverable,/Creative concept/);});
test('office task contains deadline, tools, department and decision options',()=>{const t=createOfficeTask('admin-staff',1);assert.ok(t.deadline);assert.ok(t.tools.length);assert.ok(t.options.length>=2);assert.equal(t.department,'General Affairs & Administration');});
test('office event evaluates professional response',()=>{const e=officeEvent('accounting-staff',0);assert.ok(e.title);assert.equal(evaluateOfficeEvent(e,0).score,95);assert.equal(evaluateOfficeEvent(e,1).score,35);});
