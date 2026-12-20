/* Spreadsheet interchange for the documented, vendor-neutral review format. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./engine.js'):root.RegiEngine);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.RegiCsv=api;
})(globalThis,function(E){
  'use strict';
  const columns=['kind','caseId','caseLabel','id','pointId','label','table','address','type','scale','byteOrder','wordOrder','unit','value','expected','tolerance'];
  function parse(text){
    text=text.replace(/^\uFEFF/,'');
    const rows=[];let row=[],cell='',quoted=false,closed=false;
    const endCell=()=>{row.push(cell);cell='';closed=false;};
    const endRow=()=>{endCell();if(row.some(x=>x!==''))rows.push(row);row=[];};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
      if(c===','){endCell();continue;}
      if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue;}
      if(closed)throw Error('CSV 따옴표 뒤에 구분자가 필요합니다.');
      if(c==='"'){if(cell)throw Error('CSV 따옴표 형식을 확인하세요.');quoted=true;}else cell+=c;
    }
    if(quoted)throw Error('CSV 따옴표가 닫히지 않았습니다.');
    if(cell||row.length||closed)endRow();
    return rows;
  }
  const numeric = (s,name)=>{if(s===''||!Number.isFinite(Number(s)))throw Error(`${name} 숫자를 확인하세요.`);return Number(s);};
  const unescapeCell=s=>s.startsWith("'")&&/^[\s]*['=+@\-\t\r]/.test(s.slice(1))?s.slice(1):s;
  function fromCsv(text){
    const rows=parse(text), header=rows.shift();
    if(!header||header.length!==columns.length||columns.some(c=>!header.includes(c)))throw Error('레지리플레이 CSV 머리글을 확인하세요.');
    const d={version:1,title:'',baseline:{points:[],words:[]},candidate:{points:[],words:[]},consumers:[],cases:[]};
    const cases=new Map();let meta=0;
    const records=rows.map((r,i)=>{if(r.length!==header.length)throw Error(`${i+2}행의 열 수를 확인하세요.`);return Object.fromEntries(header.map((h,j)=>[h,unescapeCell(r[j])]));});
    for(const r of records)if(r.kind==='case'){
      if(cases.has(r.caseId))throw Error('조건 ID가 중복됩니다.');
      const c={id:r.caseId,label:r.caseLabel,baselineWords:[],candidateWords:[],expected:Object.create(null)};cases.set(r.caseId,c);d.cases.push(c);
    }
    for(const r of records){
      const p=()=>({id:r.id,table:r.table,address:numeric(r.address,'주소'),type:r.type,scale:numeric(r.scale,'배율'),byteOrder:r.byteOrder,wordOrder:r.wordOrder,unit:r.unit});
      const w=()=>({table:r.table,address:numeric(r.address,'주소'),value:numeric(r.value,'워드')});
      const getCase=()=>{const c=cases.get(r.caseId);if(!c)throw Error('조건 ID를 찾지 못했습니다.');return c;};
      switch(r.kind){
        case 'meta': if(++meta>1)throw Error('제목 행이 중복됩니다.');d.title=r.label;break;
        case 'baseline_point':d.baseline.points.push(p());break;
        case 'candidate_point':d.candidate.points.push(p());break;
        case 'consumer':d.consumers.push({...p(),pointId:r.pointId,label:r.label,expected:numeric(r.expected,'기대값'),tolerance:numeric(r.tolerance,'허용오차')});break;
        case 'baseline_word':d.baseline.words.push(w());break;
        case 'candidate_word':d.candidate.words.push(w());break;
        case 'case':break;
        case 'case_baseline_word':getCase().baselineWords.push(w());break;
        case 'case_candidate_word':getCase().candidateWords.push(w());break;
        case 'case_expected':{const c=getCase();if(Object.hasOwn(c.expected,r.id))throw Error('조건별 기대값이 중복됩니다.');c.expected[r.id]=numeric(r.expected,'기대값');break;}
        default:throw Error(`알 수 없는 행 유형 · ${r.kind}`);
      }
    }
    E.validate(d);return d;
  }
  function toCsv(d){
    E.validate(d);const records=[];
    const add=(kind,fields={})=>records.push({kind,...fields});
    add('meta',{label:d.title});
    for(const side of ['baseline','candidate']){
      d[side].points.forEach(p=>add(side+'_point',p));
      d[side].words.forEach(w=>add(side+'_word',w));
    }
    d.consumers.forEach(c=>add('consumer',c));
    for(const c of d.cases||[]){
      add('case',{caseId:c.id,caseLabel:c.label});
      c.baselineWords.forEach(w=>add('case_baseline_word',{caseId:c.id,...w}));
      c.candidateWords.forEach(w=>add('case_candidate_word',{caseId:c.id,...w}));
      for(const [id,expected] of Object.entries(c.expected))add('case_expected',{caseId:c.id,id,expected});
    }
    const encode=x=>{if(x===undefined||x===null)return '""';let s=String(x);if(typeof x==='string'&&/^[\s]*['=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    return '\uFEFF'+[columns.map(encode).join(','),...records.map(r=>columns.map(k=>encode(r[k])).join(','))].join('\r\n');
  }
  return {fromCsv,toCsv};
});
