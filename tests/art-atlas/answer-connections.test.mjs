import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSample} from '../../tools/art-atlas-preview/sample-profile.mjs';
import {answerConnections} from '../../public/art-atlas/answer-connections.mjs';

const {portrait,rounds,works}=buildSample('reverse');
const find=(id,p=portrait)=>answerConnections(p,works,rounds).find(c=>c.id===id);
function copy(){
  const {responseLedger,recognition,inquiry}=portrait.intelligence;
  return {...portrait,intelligence:{recognition,inquiry,responseLedger:structuredClone(responseLedger)},
    reportedGridMaps:structuredClone(portrait.reportedGridMaps),
    reportedContextChanges:structuredClone(portrait.reportedContextChanges)};
}

test('linked evidence stays bound to eligible works and includes counterexamples',()=>{
  const byRound=new Map(rounds.map(r=>[r.id,new Set(r.works.map(w=>w.id))]));
  for(const line of portrait.answerConnections){
    const rows=[...line.support,...line.counter||[]];
    for(const row of rows)for(const id of row.workIds)assert.ok(byRound.get(row.roundId).has(id));
    for(const id of line.workIds)assert.ok(rows.some(r=>r.workIds.includes(id)));
    for(const row of line.table?.rows||[])assert.ok(rows.some(r=>r.workIds.includes(row.workId)));
  }
  assert.equal(find('appeal').support.length,3);
  assert.equal(find('attention').table.rows.length,4);
  assert.equal(find('meaning').table.rows.length,16);
  assert.equal(find('connection').table.rows.length,8);
  assert.equal(find('recognition').workIds.length,2);
  assert.equal(find('admiration').support.length,1);
  const high=find('return').table.rows.filter(r=>r.values[0]>=65);
  assert.equal(high.length,7);
  assert.equal(high.filter(r=>r.values[2]<75).length,1);
});

test('appreciation and later dislike are separate claims with independent sources',()=>{
  const p=copy(),context=find('context');
  assert.match(context.text,/The Ambassadors/);
  const id=context.workIds[0];
  for(const l of p.intelligence.responseLedger.filter(l=>l.construct==='overall-dislikes'))
    l.selectedIds=l.selectedIds.filter(i=>i!==id);
  assert.doesNotMatch(find('context',p).text,/dislike/);
  p.reportedContextChanges.responses.find(r=>r.workId===id).uncertain=true;
  assert.equal(find('context',p),undefined);
  assert.deepEqual(find('connection',p),find('connection'));
});

test('a gallery pairing needs actual placement and both later selections',()=>{
  const [fav,disliked]=find('grouping').workIds;
  for(const id of [fav,disliked]){
    const p=copy();
    for(const l of p.intelligence.responseLedger.filter(l=>l.selectedIds))l.selectedIds=l.selectedIds.filter(i=>i!==id);
    assert.equal(find('grouping',p),undefined);
  }
  const p=copy();
  for(const l of p.intelligence.responseLedger.filter(l=>l.construct==='curate'))
    delete l.response.record.placements[disliked];
  assert.equal(find('grouping',p),undefined);
});

test('flat ratings, conflicting repeats and maps without earlier scores do not support a comparison',()=>{
  for(const [id,axis] of [['return','returnResponse'],['connection','connection'],['attention','attention'],['meaning','reading']]){
    const p=copy();
    for(const m of p.reportedGridMaps.filter(m=>m.axis===axis))for(const point of m.points)point.y=50;
    assert.equal(find(id,p),undefined);
    assert.deepEqual(find('context',p),find('context'));
  }
  const p=copy(),ledger=p.intelligence.responseLedger;
  const first=ledger.find(l=>l.roundId===find('attention').support[1].roundId);
  ledger.unshift({...first,positions:Object.fromEntries(first.workIds.map(id=>[id,100-first.positions[id]]))});
  assert.equal(find('attention',p),undefined);
  p.intelligence.responseLedger=ledger.filter(l=>l.kind!=='spectrum');
  for(const id of ['attention','connection','return','meaning','context'])assert.equal(find(id,p),undefined);
});
