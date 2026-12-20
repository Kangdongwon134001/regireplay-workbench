const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');
const sample = require('./sample.js');
const fresh = () => E.clone(sample);
test('샘플 기준값과 후보 설정을 재생한다',()=>{
  const r=E.compare(fresh());
  assert.deepEqual(r.rows.map(x=>x.before.status),['pass','pass','pass','pass']);
  assert.deepEqual(r.rows.map(x=>x.current.status),['fail','fail','fail','pass']);
  assert.deepEqual(r.rows.map(x=>x.proposal.value),[24.5,3.2,10,68]);
  assert.equal(r.changed.length,4);
});
test('선택한 수정안만 적용하고 원본은 보존한다',()=>{
  const d=fresh(), before=JSON.stringify(d), r=E.compare(d,['hmi_temperature']);
  assert.deepEqual(r.rows.map(x=>x.applied),[true,false,false,false]);
  assert.equal(r.rows[0].result.status,'pass'); assert.equal(JSON.stringify(d),before);
});
test('전체 수정안 재생은 모든 샘플 항목을 통과한다',()=>{
  assert.ok(E.compare(fresh(),sample.consumers.map(x=>x.id)).rows.every(x=>x.result.status==='pass'));
});
test('후보 항목 삭제는 확인 필요다',()=>{
  const d=fresh();d.candidate.points=d.candidate.points.filter(x=>x.id!=='temperature');
  const x=E.compare(d,['hmi_temperature']).rows[0];assert.equal(x.proposal.status,'review');assert.equal(x.applied,false);
});
test('단위가 다르면 자동 환산하지 않는다',()=>{
  const d=fresh();d.candidate.points[1].unit='K';const x=E.compare(d,['hmi_temperature']).rows[0];
  assert.equal(x.proposal.status,'review');assert.equal(x.canApply,false);
});
test('기준 설정이 주소표와 다르면 수정안 적용을 막는다',()=>{
  const d=fresh();d.consumers[0].scale=1;const x=E.compare(d).rows[0];assert.equal(x.before.status,'review');assert.equal(x.canApply,false);
});
test('우연히 같은 값이어도 바뀐 연결은 확인 대상으로 남긴다',()=>{
  const d=fresh();d.candidate.words.find(x=>x.address===0).value=245;
  d.cases[0].candidateWords.find(x=>x.address===0).value=100;
  d.cases[1].candidateWords.find(x=>x.address===0).value=400;
  const x=E.compare(d).rows[0];assert.equal(x.current.value,24.5);assert.equal(x.current.status,'review');
});
test('누락 워드와 잘못된 기대값을 통과시키지 않는다',()=>{
  const d=fresh();d.candidate.words=d.candidate.words.filter(x=>x.address!==5);
  const x=E.compare(d,['hmi_flow']).rows[2];assert.equal(x.proposal.status,'review');assert.equal(x.canApply,false);
  d.consumers[0].expected=100;assert.equal(E.compare(d).rows[0].before.status,'fail');
});
test('중복 ID와 중복 주소를 거부한다',()=>{
  const d=fresh();d.candidate.points[0].address=10;assert.throws(()=>E.validate(d),/겹칩니다/);
  const e=fresh();e.consumers[1].id=e.consumers[0].id;assert.throws(()=>E.validate(e),/중복/);
});
test('주소와 워드 경계를 검사한다',()=>{
  const d=fresh();d.baseline.points[2].address=65535;assert.throws(()=>E.validate(d),/주소 범위/);
  const e=fresh();e.candidate.words[0].value=65536;assert.throws(()=>E.validate(e),/워드 값/);
  const f=fresh();f.candidate.words.push(f.candidate.words[0]);assert.throws(()=>E.validate(f),/워드가 중복/);
});
test('부호, 바이트, 워드 순서를 확인한다',()=>{
  const d={words:[{table:'holding',address:0,value:65535},{table:'holding',address:1,value:65534}]};
  const s={table:'holding',address:0,type:'i16',scale:1,byteOrder:'AB',wordOrder:'high'};
  assert.equal(E.decode(d,s).value,-1);
  assert.equal(E.decode({words:[{table:'holding',address:0,value:0x1234}]},{...s,type:'u16',byteOrder:'BA'}).value,0x3412);
  assert.equal(E.decode(d,{...s,type:'i32',wordOrder:'high'}).value,-2);
  assert.equal(E.decode(d,{...s,type:'i32',wordOrder:'low'}).value,-65537);
});
test('무한대 부동소수점은 확인 대상으로 처리한다',()=>{
  const d=fresh();d.candidate.words.find(x=>x.address===4).value=0;d.candidate.words.find(x=>x.address===5).value=0x7f80;
  assert.equal(E.compare(d).rows[2].proposal.status,'review');
});
test('서로 다른 영역은 같은 주소를 사용할 수 있다',()=>{
  const d=fresh();d.candidate.points.push({...d.candidate.points[0],id:'input_copy',table:'input'});
  assert.doesNotThrow(()=>E.validate(d));
});
test('부정확한 배율·오차·자료형을 거부한다',()=>{
  for(const [field,value] of [['scale',0],['tolerance',-1],['type','unknown']]){
    const d=fresh();d.consumers[0][field]=value;assert.throws(()=>E.validate(d));
  }
});

test('세 조건의 수정안이 각각 기대 범위에 들어온다',()=>{
  const r=E.compare(fresh(),sample.consumers.map(x=>x.id));
  assert.equal(r.rows[0].cases.length,3);
  assert.ok(r.rows.every(x=>x.cases.every(c=>c.proposal.status==='pass'&&c.result.status==='pass')));
});

test('기본 조건이 맞아도 다른 조건이 틀리면 수정안을 막는다',()=>{
  const d=fresh();d.cases[1].candidateWords.find(x=>x.address===10).value=200;
  const x=E.compare(d,['hmi_temperature']).rows[0];
  assert.equal(x.cases[0].proposal.status,'pass');assert.equal(x.proposal.status,'fail');assert.equal(x.canApply,false);assert.equal(x.applied,false);
});

test('조건별 기대값 누락과 중복 조건을 거부한다',()=>{
  const d=fresh();delete d.cases[0].expected.hmi_flow;assert.throws(()=>E.validate(d),/기대값/);
  const e=fresh();e.cases[1].id=e.cases[0].id;assert.throws(()=>E.validate(e),/조건 ID/);
});
