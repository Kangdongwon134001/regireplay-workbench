/* Pure, offline Modbus register-image analysis. No network or device writes. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RegiEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const widths = {u16: 1, i16: 1, u32: 2, i32: 2, f32: 2};
  const clone = x => JSON.parse(JSON.stringify(x));
  const key = (table, address) => `${table}:${address}`;
  function spec(p, label) {
    if (!p || !['holding', 'input'].includes(p.table) || !Object.hasOwn(widths, p.type)) throw Error(`${label}의 영역 또는 자료형을 확인하세요.`);
    if (!Number.isInteger(p.address) || p.address < 0 || p.address + widths[p.type] > 65536) throw Error(`${label}의 주소 범위가 올바르지 않습니다.`);
    if (!Number.isFinite(p.scale) || p.scale === 0 || !['AB','BA'].includes(p.byteOrder) || !['high','low'].includes(p.wordOrder) || typeof p.unit !== 'string' || !p.unit.trim()) throw Error(`${label}의 배율·바이트 순서·단위를 확인하세요.`);
  }
  function validate(d) {
    if (!d || d.version !== 1 || typeof d.title !== 'string' || !d.title.trim() || !Array.isArray(d.consumers) || !d.consumers.length || d.consumers.length > 500) throw Error('version 1, 제목, 1~500개 소비자 항목이 필요합니다.');
    for (const name of ['baseline','candidate']) {
      const s = d[name];
      if (!s || !Array.isArray(s.points) || !Array.isArray(s.words) || s.points.length > 1000 || s.words.length > 10000) throw Error(`${name}의 points와 words를 확인하세요.`);
      const ids = new Set(), used = new Set(), words = new Set();
      for (const p of s.points) {
        if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id)) throw Error(`${name}의 항목 ID가 없거나 중복됩니다.`);
        ids.add(p.id); spec(p, p.id);
        for (let i = 0; i < widths[p.type]; i++) {
          const k = key(p.table, p.address + i);
          if (used.has(k)) throw Error(`${name}의 주소가 겹칩니다 · ${k}`);
          used.add(k);
        }
      }
      for (const w of s.words) {
        if (!w || !['holding','input'].includes(w.table) || !Number.isInteger(w.address) || w.address < 0 || w.address > 65535 || !Number.isInteger(w.value) || w.value < 0 || w.value > 65535) throw Error(`${name}의 워드 값은 0~65535 정수여야 합니다.`);
        const k = key(w.table, w.address);
        if (words.has(k)) throw Error(`${name}의 워드가 중복됩니다 · ${k}`);
        words.add(k);
      }
    }
    const ids = new Set();
    for (const c of d.consumers) {
      if (!c || typeof c.id !== 'string' || !c.id || typeof c.label !== 'string' || !c.label || typeof c.pointId !== 'string' || !c.pointId) throw Error('소비자 ID·이름·연결 ID를 확인하세요.');
      if (ids.has(c.id)) throw Error(`소비자 ID가 중복됩니다 · ${c.id}`);
      ids.add(c.id); spec(c, c.id);
      if (!Number.isFinite(c.expected) || !Number.isFinite(c.tolerance) || c.tolerance < 0) throw Error(`${c.id}의 기대값·허용오차를 확인하세요.`);
    }
    return d;
  }
  function decode(snapshot, specifier) {
    const n = widths[specifier.type];
    const index = new Map(snapshot.words.map(w => [key(w.table, w.address), w.value]));
    const words = Array.from({length:n}, (_,i) => index.get(key(specifier.table, specifier.address + i)));
    if (words.some(w => w === undefined)) return {error:'필요한 레지스터 값이 없습니다.'};
    let ordered = words.slice();
    if (n === 2 && specifier.wordOrder === 'low') ordered.reverse();
    const bytes = [];
    for (const w of ordered) {
      const pair = [w >>> 8, w & 255];
      bytes.push(...(specifier.byteOrder === 'BA' ? pair.reverse() : pair));
    }
    const buffer = new ArrayBuffer(n * 2), view = new DataView(buffer);
    bytes.forEach((b,i) => view.setUint8(i,b));
    const raw = {u16:()=>view.getUint16(0), i16:()=>view.getInt16(0), u32:()=>view.getUint32(0), i32:()=>view.getInt32(0), f32:()=>view.getFloat32(0)}[specifier.type]();
    const value = raw * specifier.scale;
    if (!Number.isFinite(value)) return {error:'유한한 숫자로 해석할 수 없습니다.', words};
    return {value, words};
  }
  function check(snapshot, c, config) {
    if (config.unit !== c.unit) return {status:'review', reason:'단위가 달라 기대값을 직접 비교할 수 없습니다.'};
    const result = decode(snapshot, config);
    if (result.error) return {...result, status:'review', reason:result.error};
    const pass = Math.abs(result.value - c.expected) <= c.tolerance + Number.EPSILON * Math.max(1,Math.abs(c.expected));
    return {...result, status:pass?'pass':'fail', reason:pass?'기대 범위 안입니다.':'기대 범위를 벗어납니다.'};
  }
  function compare(d, applied = []) {
    validate(d);
    const selected = new Set(applied);
    const candidates = new Map(d.candidate.points.map(p => [p.id,p]));
    const baseline = new Map(d.baseline.points.map(p => [p.id,p]));
    const fields = ['table','address','type','scale','byteOrder','wordOrder','unit'];
    const rows = d.consumers.map(c => {
      const proposed = candidates.get(c.pointId);
      const original = baseline.get(c.pointId);
      let before = check(d.baseline,c,c);
      if (!original || fields.some(k=>original[k] !== c[k])) before = {...before,status:'review',reason:'기준 주소표와 기존 화면 설정이 일치하지 않습니다.'};
      let current = check(d.candidate,c,c);
      const bindingChanged = !proposed || fields.some(k=>proposed[k] !== c[k]);
      if (current.status === 'pass' && bindingChanged) current = {...current,status:'review',reason:'값은 같지만 연결 설정이 변경되어 확인이 필요합니다.'};
      const proposal = proposed ? check(d.candidate,c,proposed) : {status:'review', reason:'새 주소표에서 연결 항목을 찾지 못했습니다.'};
      const canApply = before.status === 'pass' && proposal.status === 'pass';
      const useProposal = selected.has(c.id) && canApply;
      return {id:c.id, label:c.label, pointId:c.pointId, expected:c.expected, tolerance:c.tolerance, unit:c.unit,
        config:clone(c), proposed:proposed?clone(proposed):null, baselinePoint:baseline.get(c.pointId)||null,
        before, current, proposal, canApply, applied:useProposal, result:useProposal?proposal:current,
        baselineValid:before.status==='pass'};
    });
    const changed = [];
    const ids = new Set([...baseline.keys(),...candidates.keys()]);
    for (const id of ids) {
      const a = baseline.get(id), b = candidates.get(id);
      const differences = a && b ? fields.filter(k => a[k] !== b[k]) : [];
      if (!a || !b || differences.length) changed.push({id, kind:!a?'added':!b?'removed':'changed', before:a||null, after:b||null, differences});
    }
    return {title:d.title, rows, changed};
  }
  return {validate, decode, compare, widths, clone};
});
