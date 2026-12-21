import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDocs, collection, deleteDoc, writeBatch, query, where, updateDoc } from 'firebase/firestore';
import fs from 'fs';
const env = await initializeTestEnvironment({ projectId: 'demo-stray', firestore: { rules: fs.readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
const seed = async (code, n) => env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  await setDoc(doc(db, 'admins/alice'), { role: 'admin' });
  await setDoc(doc(db, `groups/${code}`), { teamName: 'T', createdBy: 'bob' });
  await setDoc(doc(db, `groups/${code}/members/bob`), { name: 'bob' });
  await setDoc(doc(db, `users/bob`), { code });
  for (let i = 0; i < n; i++) { await setDoc(doc(db, `groups/${code}/dogs/d${i}`), { name: 'd' }); await setDoc(doc(db, `groups/${code}/sightings/s${i}`), { uid: 'bob', t: i }); }
  await setDoc(doc(db, `bonuses/b_${code}`), { code });
});
const results = [];
const run = async (name, fn) => { try { await fn(); results.push(`PASS ${name}`); } catch (e) { results.push(`FAIL ${name}: ${e.code || ''} ${e.message}`); } };
const admin = env.authenticatedContext('alice').firestore();
const stranger = env.authenticatedContext('eve').firestore();

await seed('AAAAAA', 15);
await run('admin lists groups', () => assertSucceeds(getDocs(collection(admin, 'groups'))));
await run('admin deletes team one-by-one', async () => {
  const code = 'AAAAAA'; const refs = [];
  for (const col of ['dogs', 'sightings', 'upgrades', 'clears']) (await getDocs(collection(admin, 'groups', code, col))).docs.forEach(d => refs.push(d.ref));
  (await getDocs(query(collection(admin, 'bonuses'), where('code', '==', code)))).docs.forEach(d => refs.push(d.ref));
  for (const r of refs) await assertSucceeds(deleteDoc(r));
  await assertSucceeds(updateDoc(doc(admin, 'users/bob'), { code: null }));
  for (const d of (await getDocs(collection(admin, 'groups', code, 'members'))).docs) await assertSucceeds(deleteDoc(d.ref));
  await assertSucceeds(deleteDoc(doc(admin, `groups/${code}`)));
});
await seed('BBBBBB', 15);
await run('admin batch-deletes 30+ docs (old method)', async () => {
  const b = writeBatch(admin);
  for (const col of ['dogs', 'sightings', 'members']) (await getDocs(collection(admin, 'groups', 'BBBBBB', col))).docs.forEach(d => b.delete(d.ref));
  await assertSucceeds(b.commit());
});
await seed('CCCCCC', 2);
const bob = env.authenticatedContext('bob').firestore();
await run('admin classifies a sighting (dogId)', () => assertSucceeds(updateDoc(doc(admin, 'groups/CCCCCC/sightings/s0'), { dogId: 'd0', classifiedBy: 'alice', classifiedAt: 1 })));
await run('member cannot change dogId', () => assertFails(updateDoc(doc(bob, 'groups/CCCCCC/sightings/s1'), { dogId: 'd1' })));
await run('member can flag', () => assertSucceeds(updateDoc(doc(bob, 'groups/CCCCCC/sightings/s1'), { flags: ['bob'] })));
await run('stranger cannot delete team', () => assertFails(deleteDoc(doc(stranger, 'groups/CCCCCC'))));
const R = { lat: 23.56, lng: 120.47, when: 1, t: 1, uid: 'eve', code: 'X', valid: true, locSrc: 'exif' };
await run('anyone signed in can create own report', () => assertSucceeds(setDoc(doc(stranger, 'reports/r1'), R)));
await run('anyone signed in can read all reports', () => assertSucceeds(getDocs(collection(bob, 'reports'))));
await run('report can carry photo fingerprint', () => assertSucceeds(setDoc(doc(stranger, 'reports/r7'), { ...R, ph: '00ff00ff00ff00ff' })));
await run('report can carry a thumbnail', () => assertSucceeds(setDoc(doc(stranger, 'reports/r2'), { ...R, thumb: 'data:' })));
await run('report can carry dog color key', () => assertSucceeds(setDoc(doc(stranger, 'reports/r5'), { ...R, dog: 'd0' })));
await run('report cannot carry dog name', () => assertFails(setDoc(doc(stranger, 'reports/r6'), { ...R, dogName: '小黑' })));
await run('player cannot recolor report', () => assertFails(updateDoc(doc(stranger, 'reports/r5'), { dog: 'd1' })));
await run('admin can set report dog', () => assertSucceeds(updateDoc(doc(admin, 'reports/r5'), { dog: 'd1' })));
await run('cannot report as someone else', () => assertFails(setDoc(doc(stranger, 'reports/r3'), { ...R, uid: 'bob' })));
await run('admin can backfill reports', () => assertSucceeds(setDoc(doc(admin, 'reports/r4'), { ...R, uid: 'bob' })));
await run('player cannot delete report', () => assertFails(deleteDoc(doc(stranger, 'reports/r1'))));
await run('player can read catalog', () => assertSucceeds(getDocs(collection(bob, 'catalog'))));
await run('player cannot edit catalog', () => assertFails(setDoc(doc(bob, 'catalog/x'), { name: 'x' })));
await run('admin can edit catalog', () => assertSucceeds(setDoc(doc(admin, 'catalog/x'), { name: 'x' })));
console.log(results.join('\n'));
await env.cleanup();
if (results.some(r => r.startsWith('FAIL') && !r.includes('old method'))) process.exit(1);
