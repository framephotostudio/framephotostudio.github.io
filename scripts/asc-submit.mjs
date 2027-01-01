// App Store Connect helper. MODE=check only reads. MODE=submit attaches the build to version 1.0, sets the review notes and submits.
import crypto from 'node:crypto'; import fs from 'node:fs';
const { KEY_ID, ISSUER, KEY_P8, MODE = 'check', BUILD = '46', BUNDLE = 'app.facecouture.studio' } = process.env;
const NOTES = fs.readFileSync('scripts/review-notes.txt', 'utf8').trim();
function jwt() { const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
  const h = b({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), p = b({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
  const s = crypto.sign('sha256', Buffer.from(h + '.' + p), { key: KEY_P8.replace(/\\n/g, '\n'), dsaEncoding: 'ieee-p1363' }).toString('base64url'); return h + '.' + p + '.' + s; }
async function api(method, path, body) { const r = await fetch('https://api.appstoreconnect.apple.com' + path, { method, headers: { Authorization: 'Bearer ' + jwt(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(method + ' ' + path + ' -> ' + r.status + ' ' + t.replace(/\s+/g, ' ').slice(0, 4000)); return t ? JSON.parse(t) : {}; }
const out = []; const say = (...a) => { const l = a.join(' '); out.push(l); console.log(l); };
try {
  const app = (await api('GET', `/v1/apps?filter[bundleId]=${BUNDLE}`)).data[0]; say('App:', app.attributes.name, app.id);
  const vers = (await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
  for (const v of vers) say('Version', v.attributes.versionString, 'state:', v.attributes.appStoreState, '| release:', v.attributes.releaseType);
  const v = vers.find(x => x.attributes.versionString.startsWith('1.0')); if (!v) throw new Error('no 1.0 version');
  const cur = await api('GET', `/v1/appStoreVersions/${v.id}/build`).catch(() => ({})); say('Build attached now:', cur.data ? cur.data.attributes.version : 'none');
  const bs = (await api('GET', `/v1/builds?filter[app]=${app.id}&filter[version]=${BUILD}&limit=5`)).data;
  const b = bs[0]; say('Build', BUILD, b ? ('processing: ' + b.attributes.processingState + ' | expired: ' + b.attributes.expired + ' | encryption answered: ' + (b.attributes.usesNonExemptEncryption === false ? 'yes (none)' : String(b.attributes.usesNonExemptEncryption))) : 'NOT FOUND');
  const info = (await api('GET', `/v1/apps/${app.id}/appInfos`)).data;
  for (const i of info) { say('App info state:', i.attributes.appStoreState || i.attributes.state, '| age rating:', i.attributes.appStoreAgeRating);
    const loc = (await api('GET', `/v1/appInfos/${i.id}/appInfoLocalizations`)).data; for (const l of loc) say('  Name:', l.attributes.name, '| Subtitle:', l.attributes.subtitle, '| Privacy URL:', l.attributes.privacyPolicyUrl); }
  const vl = (await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`)).data;
  for (const l of vl) { const d = (l.attributes.description || ''); say('Listing', l.attributes.locale, '| keywords:', l.attributes.keywords, '| description mentions AI/price:', /\bAI\b|\$\d|subscri|free trial/i.test(d) ? 'YES' : 'no', '| support:', l.attributes.supportUrl);
    const shots = (await api('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets`)).data; say('  Screenshot sets:', shots.map(s => s.attributes.screenshotDisplayType).join(', ') || 'none'); }
  let rd = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreReviewDetail`).catch(() => ({}));
  say('Review notes now:', rd.data ? JSON.stringify((rd.data.attributes.notes || '').slice(0, 120)) + ' | demo account required: ' + rd.data.attributes.demoAccountRequired : 'none');
  const subs = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&limit=10`)).data;
  for (const s of subs) say('Review submission', s.id, 'state:', s.attributes.state, s.attributes.submittedDate || '');

  if (MODE === 'check' || MODE === 'submit') {
    const show = (k, o) => say('DIAG', k + ':', JSON.stringify(o).slice(0, 900));
    const full = (await api('GET', `/v1/apps/${app.id}`)).data.attributes; show('app', { contentRights: full.contentRightsDeclaration, primaryLocale: full.primaryLocale });
    const va = (await api('GET', `/v1/appStoreVersions/${v.id}`)).data.attributes; show('version', { copyright: va.copyright, releaseType: va.releaseType, earliest: va.earliestReleaseDate, downloadable: va.downloadable });
    for (const i of info) { const ar = await api('GET', `/v1/appInfos/${i.id}/ageRatingDeclaration`).catch(e => ({ err: e.message }));
      if (ar.data) { const a = ar.data.attributes; const empty = Object.keys(a).filter(k => a[k] === null); show('age rating blanks', empty); } else show('age rating', ar.err);
      const pc = await api('GET', `/v1/appInfos/${i.id}/primaryCategory`).catch(e => ({ err: e.message })); show('category', pc.data ? pc.data.id : pc.err); }
    const pr = await api('GET', `/v1/apps/${app.id}/appPriceSchedule`).catch(e => ({ err: e.message })); show('price schedule', pr.data ? 'set' : pr.err);
    const av = await api('GET', `/v2/appAvailabilities/${app.id}`).catch(e => ({ err: e.message })); show('availability', av.data ? av.data.attributes : (av.err || '').slice(0, 200));
    const rdx = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreReviewDetail`).catch(() => ({})); if (rdx.data) { const a = rdx.data.attributes; show('review contact', { first: !!a.contactFirstName, last: !!a.contactLastName, phone: !!a.contactPhone, email: !!a.contactEmail }); }
    for (const l of vl) { const a = (await api('GET', `/v1/appStoreVersionLocalizations/${l.id}`)).data.attributes; show('listing ' + l.attributes.locale, { desc: (a.description || '').length, kw: !!a.keywords, support: a.supportUrl, marketing: a.marketingUrl }); }
  }

  if (MODE === 'check') {
    const D = (k, o) => say('DEEP', k + ':', typeof o === 'string' ? o : JSON.stringify(o).slice(0, 1200));
    let url = `/v2/appAvailabilities/${app.id}/territoryAvailabilities?include=territory&limit=200`, on = 0, off = [], tot = 0;
    while (url) { const r = await api('GET', url); for (const t of r.data) { tot++; const id = ((t.relationships.territory || {}).data || {}).id; if (t.attributes.available) on++; else off.push(id); }
      url = r.links && r.links.next ? r.links.next.replace('https://api.appstoreconnect.apple.com', '') : null; }
    D('territories', { total: tot, available: on, off: off.slice(0, 20) });
    const subs = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&limit=10`)).data;
    for (const sb of subs) { const it = await api('GET', `/v1/reviewSubmissions/${sb.id}/items?include=appStoreVersion`).catch(e => ({ data: [], err: e.message }));
      D('submission ' + sb.id.slice(0, 8), { state: sb.attributes.state, submittedDate: sb.attributes.submittedDate, platform: sb.attributes.platform, items: it.data.map(i => [i.attributes.state, ((i.relationships.appStoreVersion || {}).data || {}).id]) }); }
    const ver = (await api('GET', `/v1/appStoreVersions/${v.id}`)).data.attributes; D('version', { appStoreState: ver.appStoreState, appVersionState: ver.appVersionState, createdDate: ver.createdDate });
    const ag = await api('GET', `/v1/apps/${app.id}/appStoreVersionExperimentsV2`).catch(() => null);
    const bl = await api('GET', `/v1/apps/${app.id}/betaAppReviewDetail`).catch(e => ({ err: e.message.slice(0, 200) })); 
  }

  if (MODE === 'release') {
    const st = (await api('GET', `/v1/appStoreVersions/${v.id}`)).data.attributes;
    say('Before release, version state:', st.appStoreState, '/', st.appVersionState);
    if (st.appStoreState !== 'PENDING_DEVELOPER_RELEASE' && st.appVersionState !== 'PENDING_DEVELOPER_RELEASE') { say('NOT RELEASED: version is not approved and waiting for release'); }
    else {
      await api('POST', '/v1/appStoreVersionReleaseRequests', { data: { type: 'appStoreVersionReleaseRequests', relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
      say('RELEASE REQUESTED');
      await new Promise(r => setTimeout(r, 20000));
      const a = (await api('GET', `/v1/appStoreVersions/${v.id}`)).data.attributes; say('After release, version state:', a.appStoreState, '/', a.appVersionState);
    }
  }

  if (MODE === 'sales') {
    const zlib = await import('node:zlib'); let total = 0, upd = 0;
    for (const d of ['2026-12-25','2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31']) {
      const r = await fetch(`https://api.appstoreconnect.apple.com/v1/salesReports?filter[frequency]=DAILY&filter[reportType]=SALES&filter[reportSubType]=SUMMARY&filter[vendorNumber]=95028498&filter[reportDate]=${d}&filter[version]=1_1`, { headers: { Authorization: 'Bearer ' + jwt(), Accept: 'application/a-gzip' } });
      if (!r.ok) { const t = await r.text(); say('SALES', d, 'no report:', r.status, (t.match(/"detail" : "([^"]+)"/) || [,''])[1] || t.slice(0, 200)); continue; }
      const txt = zlib.gunzipSync(Buffer.from(await r.arrayBuffer())).toString();
      const rows = txt.trim().split('\n'); const h = rows[0].split('\t'); const iU = h.indexOf('Units'), iT = h.indexOf('Product Type Identifier'), iA = h.indexOf('Apple Identifier'), iC = h.indexOf('Country Code');
      let n = 0, u = 0; const cc = {};
      for (const row of rows.slice(1)) { const c = row.split('\t'); if (c[iA] !== app.id) continue; const units = +c[iU] || 0; if (/^1/.test(c[iT])) { n += units; cc[c[iC]] = (cc[c[iC]] || 0) + units; } else if (/^7/.test(c[iT])) u += units; }
      total += n; upd += u; say('SALES', d, 'downloads:', n, Object.keys(cc).length ? JSON.stringify(cc) : '');
    }
    say('SALES TOTAL downloads:', total, '| updates:', upd);
  }
  if (MODE === 'meta') {
    const M = JSON.parse(fs.readFileSync('scripts/listing-1.0.json', 'utf8'));
    for (const i of info) { const loc = (await api('GET', `/v1/appInfos/${i.id}/appInfoLocalizations`)).data;
      for (const l of loc) if (l.attributes.locale === 'en-US') { await api('PATCH', `/v1/appInfoLocalizations/${l.id}`, { data: { type: 'appInfoLocalizations', id: l.id, attributes: { name: M.name, subtitle: M.subtitle } } }); say('Set name + subtitle'); } }
    for (const l of vl) if (l.attributes.locale === 'en-US') { await api('PATCH', `/v1/appStoreVersionLocalizations/${l.id}`, { data: { type: 'appStoreVersionLocalizations', id: l.id, attributes: { description: M.description, keywords: M.keywords, promotionalText: M.promo } } }); say('Set description, keywords, promotional text'); }
    if (rd.data) { await api('PATCH', `/v1/appStoreReviewDetails/${rd.data.id}`, { data: { type: 'appStoreReviewDetails', id: rd.data.id, attributes: { notes: NOTES, demoAccountRequired: false } } }); say('Set review notes'); }
    const info2 = (await api('GET', `/v1/apps/${app.id}/appInfos`)).data;
    for (const i of info2) { const loc = (await api('GET', `/v1/appInfos/${i.id}/appInfoLocalizations`)).data; for (const l of loc) say('NOW Name:', l.attributes.name, '| Subtitle:', l.attributes.subtitle); }
    const vl2 = (await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`)).data;
    for (const l of vl2) say('NOW keywords:', l.attributes.keywords, '| description mentions AI/price:', /\bAI\b|\$\d|subscri|free trial/i.test(l.attributes.description || '') ? 'YES' : 'no');
  }

  if (MODE === 'shots') {
    const en = vl.find(l => l.attributes.locale === 'en-US') || vl[0]; if (!en) throw new Error('no listing');
    const sets = (await api('GET', `/v1/appStoreVersionLocalizations/${en.id}/appScreenshotSets`)).data;
    for (const st of sets) { await api('DELETE', `/v1/appScreenshotSets/${st.id}`); say('Removed old screenshot set', st.attributes.screenshotDisplayType); }
    const T = process.env.SHOT_TYPE || 'APP_IPHONE_67';
    const set = (await api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: T }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: en.id } } } } })).data;
    say('Created screenshot set', T);
    const ids = [];
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const file = `store/shots-1.0/${n}.png`, buf = fs.readFileSync(file);
      const sh = (await api('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: `face-couture-${n}.png`, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } })).data;
      for (const op of sh.attributes.uploadOperations) {
        const h = {}; for (const x of op.requestHeaders || []) h[x.name] = x.value;
        const r = await fetch(op.url, { method: op.method, headers: h, body: buf.subarray(op.offset, op.offset + op.length) }); if (!r.ok) throw new Error('upload part failed ' + r.status);
      }
      await api('PATCH', `/v1/appScreenshots/${sh.id}`, { data: { type: 'appScreenshots', id: sh.id, attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') } } });
      ids.push(sh.id); say('Uploaded screenshot', n);
    }
    for (let t = 0; t < 40; t++) {
      await new Promise(r => setTimeout(r, 6000));
      const st = []; for (const id of ids) { const a = (await api('GET', `/v1/appScreenshots/${id}`)).data.attributes; st.push((a.assetDeliveryState || {}).state + ((a.assetDeliveryState || {}).errors || []).map(e => ' ' + (e.description || e.code)).join('')); }
      if (st.every(x => x.startsWith('COMPLETE')) || st.some(x => x.startsWith('FAILED')) || t === 39) { st.forEach((x, i) => say('Screenshot', i + 1, 'Apple status:', x)); break; }
    }
  }
  if (MODE === 'submit') {
    { let url = `/v2/appAvailabilities/${app.id}/territoryAvailabilities?include=territory&limit=200`, chn = null, n = 0;
      while (url && !chn) { const r = await api('GET', url); n += r.data.length; chn = r.data.find(t => ((t.relationships.territory || {}).data || {}).id === 'CHN');
        url = r.links && r.links.next ? r.links.next.replace('https://api.appstoreconnect.apple.com', '') : null; }
      if (!chn) say('China mainland not found among', n, 'territories');
      else if (chn.attributes.available === false) say('China mainland already off');
      else { await api('PATCH', `/v1/territoryAvailabilities/${chn.id}`, { data: { type: 'territoryAvailabilities', id: chn.id, attributes: { available: false } } }); say('China mainland turned off (other countries unchanged)'); } }
    for (const i of info) { const ar = (await api('GET', `/v1/appInfos/${i.id}/ageRatingDeclaration`)).data; const a = ar.attributes; const want = {};
      for (const k of ['datingAndRelationships', 'sharedLocation']) if (k in a && a[k] === null) want[k] = false;
      if (Object.keys(want).length) { let ok = null;
        for (const val of [false, 'NONE']) { const body = {}; for (const k in want) body[k] = val;
          try { await api('PATCH', `/v1/ageRatingDeclarations/${ar.id}`, { data: { type: 'ageRatingDeclarations', id: ar.id, attributes: body } }); ok = val; break; } catch (e) { say('Age rating answer as', JSON.stringify(val), 'refused:', e.message.slice(0, 500)); } }
        if (ok === null) throw new Error('could not answer the new age rating questions');
        say('Answered new age rating questions (No):', Object.keys(want).join(', '), 'as', JSON.stringify(ok)); }
      const r2 = (await api('GET', `/v1/appInfos/${i.id}`)).data.attributes; say('Age rating now:', r2.appStoreAgeRating); }
    if (!b || b.attributes.processingState !== 'VALID') throw new Error('build ' + BUILD + ' is not ready');
    if (b.attributes.usesNonExemptEncryption !== false) await api('PATCH', `/v1/builds/${b.id}`, { data: { type: 'builds', id: b.id, attributes: { usesNonExemptEncryption: false } } });
    await api('PATCH', `/v1/appStoreVersions/${v.id}/relationships/build`, { data: { type: 'builds', id: b.id } }); say('Attached build', BUILD);
    if (rd.data) await api('PATCH', `/v1/appStoreReviewDetails/${rd.data.id}`, { data: { type: 'appStoreReviewDetails', id: rd.data.id, attributes: { notes: NOTES, demoAccountRequired: false } } });
    else await api('POST', `/v1/appStoreReviewDetails`, { data: { type: 'appStoreReviewDetails', attributes: { notes: NOTES, demoAccountRequired: false }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
    say('Review notes set');
    for (const o of subs.filter(s => s.attributes.state === 'UNRESOLVED_ISSUES')) {
      const r = await api('PATCH', `/v1/reviewSubmissions/${o.id}`, { data: { type: 'reviewSubmissions', id: o.id, attributes: { canceled: true } } }).catch(e => ({ err: e.message }));
      say('Close old rejected submission:', r.err ? r.err.slice(0, 600) : 'ok ' + r.data.attributes.state); }
    await new Promise(r => setTimeout(r, 15000));
    const subs2 = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&limit=10`)).data;
    for (const s of subs2) say('Submission now', s.id, s.attributes.state);
    let sub = subs2.find(s => ['READY_FOR_REVIEW'].includes(s.attributes.state));
    if (!sub) { sub = (await api('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
      await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } }, appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } }); }
    const items = (await api('GET', `/v1/reviewSubmissions/${sub.id}/items?include=appStoreVersion`)).data;
    say('Items in submission:', items.map(i => i.attributes.state + ' ' + ((i.relationships.appStoreVersion || {}).data || {}).id).join(', ') || 'none');
    if (!items.some(i => ((i.relationships.appStoreVersion || {}).data || {}).id === v.id)) {
      await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } }, appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } }); say('Added version 1.0 to the submission'); }
    for (const i of items) if (i.attributes.state === 'REJECTED') { const r = await api('PATCH', `/v1/reviewSubmissionItems/${i.id}`, { data: { type: 'reviewSubmissionItems', id: i.id, attributes: { resolved: true } } }).catch(e => ({ err: e.message })); say('Mark rejected item resolved:', r.err ? r.err.slice(0, 400) : 'ok ' + r.data.attributes.state); }
    let done = false;
    for (let t = 0; t < 3 && !done; t++) {
      try { await api('PATCH', `/v1/reviewSubmissions/${sub.id}`, { data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } } }); done = true; say('SUBMITTED for review'); }
      catch (e) { say('Try', t + 1, 'not yet:', e.message.match(/"detail" : "([^"]+)"(?![\s\S]*"detail")/) ? e.message.match(/"detail" : "([^"]+)"(?![\s\S]*"detail")/)[1] : e.message.slice(0, 300)); await new Promise(r => setTimeout(r, 60000)); }
    }
    if (!done) throw new Error('Apple still says the version is not ready');
    const after = (await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=3`)).data;
    for (const x of after) say('NOW: version', x.attributes.versionString, 'state:', x.attributes.appStoreState);
  }
} catch (e) { say('PROBLEM:', e.message); process.exitCode = 1; }
fs.mkdirSync('asc-out', { recursive: true }); fs.writeFileSync('asc-out/result.txt', out.join('\n') + '\n');
