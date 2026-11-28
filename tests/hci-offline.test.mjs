import test from 'node:test';
import assert from 'node:assert/strict';
import {getExportEligibility} from '../lib/export-eligibility.ts';
import {formatStoreCurrency, getStoreCurrencySymbol} from '../lib/currency.ts';
import {nextWorkflowStage} from '../lib/workflow.ts';
import {resolveLoad} from '../lib/load-state.ts';
import {beginImport, confirmChunk} from '../lib/import-progress.ts';
import {describeError} from '../lib/error-presentation.ts';

test('export blocks missing or critical validation and allows warnings', () => {
  for (const report of [null, undefined, {can_export: false, critical_count: 0}, {can_export: true, critical_count: 1}]) assert.equal(getExportEligibility(report).canExport, false);
  assert.equal(getExportEligibility({can_export: true, critical_count: 0, warning_count: 3}).canExport, true);
});
test('workflow follows review, preparation and download', () => {
  let stage = 'idle';
  for (const [event, expected] of [['start','generating_preview'], ['preview_ready','preview_generated'], ['prepare','csv_prepared'], ['download','csv_downloaded'], ['confirm_upload','confirmed_uploaded'], ['reset','idle']]) {
    stage = nextWorkflowStage(stage, event); assert.equal(stage, expected);
  }
  assert.equal(nextWorkflowStage('idle','download'),'idle');
});
test('load resolution keeps failures distinct from empty', () => {
  assert.equal(resolveLoad(false,null,null,()=>true).status, 'unauthenticated');
  assert.equal(resolveLoad(true,'failed',null,()=>true).status, 'error');
  assert.equal(resolveLoad(true,null,[],a=>a.length===0).status, 'empty');
  assert.equal(resolveLoad(true,null,[1],a=>a.length===0).status, 'loaded');
});
test('currency follows US and UK stores including negative and unknown', () => {
  assert.equal(formatStoreCurrency(0, 'USD'), '$0.00');
  assert.equal(formatStoreCurrency(-1.5, 'GBP'), '-£1.50');
  assert.equal(getStoreCurrencySymbol('USD'), '$'); assert.equal(getStoreCurrencySymbol('GBP'), '£');
  assert.equal(getStoreCurrencySymbol('INVALID'), 'INVALID');
  assert.equal(formatStoreCurrency(5, 'INVALID'), 'INVALID 5.00');
});
test('import retries only unconfirmed rows and retains cumulative counts', () => {
  const rows = Array.from({length:1200}, (_,i)=>i); let p = beginImport(rows);
  p = confirmChunk(p,500); assert.equal(p.imported,500); assert.equal(p.unconfirmed.length,700); assert.equal(p.unconfirmed[0],500);
  p = confirmChunk(p,500); assert.equal(p.imported,1000); assert.equal(p.unconfirmed.length,200); assert.equal(p.unconfirmed[0],1000);
  assert.throws(()=>confirmChunk(p,201), RangeError);
});
test('error presentation does not confuse local rate and polling timeout', () => {
  const local = describeError({code:'RATE_LIMITED_LOCAL', message:'limited', quota_status:'not_charged', retry_after_seconds:7});
  assert.match(local.fix,/7 seconds/); assert.doesNotMatch(local.reason,/eBay/);
  const timeout = describeError({code:'JOB_POLL_TIMEOUT',message:'pending',quota_status:'unknown'});
  assert.equal(timeout.checkStatus,true); assert.match(timeout.safe,/could not be confirmed/); assert.doesNotMatch(timeout.safe,/released/);
  assert.match(describeError({code:'EBAY_DAILY_LIMIT_EXCEEDED',message:'quota'}).reason,/eBay/);
});

 test('edited titles are checked before export and download', () => {
  const passed = {can_export:true, critical_count:0};
  assert.equal(getExportEligibility(passed, {sku: ''}).canExport,false);
  assert.equal(getExportEligibility(passed, {sku: 'x'.repeat(81)}).canExport,false);
  assert.equal(getExportEligibility(passed, {sku: 'Valid title'}).canExport,true);
});
test('structured error parser handles HTTP, SSE and unknown responses', async () => {
  const {parseStructuredAppError} = await import('../lib/error-presentation.ts');
  assert.equal(parseStructuredAppError({error:'slow down', code:'RATE_LIMITED_LOCAL',quota_status:'not_charged'}).code,'RATE_LIMITED_LOCAL');
  assert.equal(parseStructuredAppError({message:'timeout',code:'JOB_POLL_TIMEOUT',job_id:'x'}).quota_status,'unknown');
  assert.equal(parseStructuredAppError(null).code,'UNKNOWN_ERROR');
});
test('tab navigation wraps and supports Home and End', async () => {
  const {nextTabIndex} = await import('../lib/tab-navigation.ts');
  assert.equal(nextTabIndex('ArrowLeft',0,3),2); assert.equal(nextTabIndex('ArrowRight',2,3),0);
  assert.equal(nextTabIndex('Home',2,3),0); assert.equal(nextTabIndex('End',0,3),2);
  assert.equal(nextTabIndex('Tab',0,3),null);
});
test('export handler rejects missing auth and cross-owner jobs, retries safely', async () => {
  const {performJobExport} = await import('../lib/export-job.ts');
  let calls = 0;
  const deps = {authenticate: async () => 'owner', ownsJob: async (job,user) => job === 'job1' && user === 'owner', sync: async () => { calls++; return 2; }};
  assert.equal((await performJobExport('job1','',deps)).status,401);
  assert.equal((await performJobExport('foreign','token',deps)).status,404);
  assert.equal(calls,0);
  assert.equal((await performJobExport('job1','token',deps)).status,200);
  assert.equal((await performJobExport('job1','token',deps)).status,200);
  const error = await performJobExport('job1','token',{...deps,sync:async()=>{throw new Error('db');}});
  assert.equal(error.status,503);
});
test('configuration labels have a target or wrap their control', async () => {
  const {readFileSync} = await import('node:fs');
  for (const file of ['app/tool/page.tsx', 'components/pipeline/PricingControls.tsx']) {
    const source = readFileSync(file, 'utf8');
    const labels = [...source.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/g)];
    const orphans = labels.filter(([,attrs,body]) => !/htmlFor\s*=/.test(attrs) && !/<(?:input|select|textarea)\b/.test(body));
    assert.equal(orphans.length, 0, `${file} has orphan labels`);
  }
});
test('tab groups expose labelled tab and panel linkage', async () => {
  const {readFileSync} = await import('node:fs');
  const source = readFileSync('app/tool/page.tsx', 'utf8');
  assert.equal((source.match(/role="tablist"/g) ?? []).length,2);
  for (const group of ['setup','pricing']) {
    assert.ok(source.includes(`${group}-tab-`));
    assert.ok(source.includes(`${group}-panel-`));
    assert.ok(source.includes('aria-controls='));
    assert.ok(source.includes('aria-labelledby='));
  }
});

test('revise edits reject invalid price, quantity and title', async () => {
  const { validateEditedRow } = await import('../lib/edited-row.ts');
  for (const v of ['', '0', '-1', 'NaN']) assert.ok(validateEditedRow({StartPrice:v}).StartPrice);
  for (const v of ['', '0', '-1', '1.5']) assert.ok(validateEditedRow({Quantity:v}).Quantity);
  assert.deepEqual(validateEditedRow({StartPrice:'5.20',Quantity:'3',Title:'Valid'}), {});
});
test('linked pricing tooltip descriptions remain referenced by their controls', async () => {
  const {readFileSync} = await import('node:fs');
  const source = readFileSync('app/tool/page.tsx', 'utf8');
  for (const id of ['pricing-multiplier','pricing-target_profit','pricing-marketplace_fee','pricing-ad_rate','pricing-other_deduction','pricing-source_buffer','pricing-price_offset','calc-category','calc-storeTier']) {
    assert.ok(source.includes(`id="hint-${id}"`), `missing hint for ${id}`);
    assert.ok(source.includes(`id="${id}" aria-describedby="hint-${id}"`), `missing description on ${id}`);
  }
});
test('seller workspace has no hardcoded dollar figures or dollar-prefixed interpolations', async () => {
  const fs = await import('node:fs'); const path = await import('node:path');
  function files(dir) { return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)): /\.(ts|tsx)$/.test(e.name)?[path.join(dir,e.name)]:[]); }
  const roots = ['app/tool','app/inventory','app/listings','app/exports','components/inventory','components/pipeline'];
  for (const file of roots.flatMap(files)) assert.doesNotMatch(fs.readFileSync(file,'utf8'), /\$\d|\$\$\{/, file);
});
