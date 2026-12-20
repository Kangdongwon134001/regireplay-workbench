const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('./csv.js');
const sample=require('./sample.js');
const plain=x=>JSON.parse(JSON.stringify(x));
test('CSV 샘플 왕복에서 모든 조건과 설정을 보존한다',()=>{
  assert.deepEqual(plain(C.fromCsv(C.toCsv(sample))),sample);
});
test('쉼표, 줄바꿈, 따옴표와 수식 시작 문자를 안전하게 왕복한다',()=>{
  const d=plain(sample);d.title='=SUM(1,2)\n"설비"';d.consumers[0].label="'표시";
  const csv=C.toCsv(d);assert.ok(csv.includes("\"'=SUM"));assert.deepEqual(plain(C.fromCsv(csv)),d);
});
test('잘못된 머리글과 중복 기대값을 거부한다',()=>{
  assert.throws(()=>C.fromCsv('a,b\n1,2'),/머리글/);
  const csv=C.toCsv(sample), last=csv.split('\r\n').at(-1);
  assert.throws(()=>C.fromCsv(csv+'\r\n'+last),/중복/);
  assert.throws(()=>C.fromCsv(csv+'\r\n"oops'),/따옴표/);
});
