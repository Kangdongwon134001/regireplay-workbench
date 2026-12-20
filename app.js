(() => {
  'use strict';
  const E = globalThis.RegiEngine, C = globalThis.RegiCsv, $ = s => document.querySelector(s);
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    replay:'<path d="M4 12h4l2-6 4 12 2-6h4"/>',
    maps:'<path d="M4 6h6v12H4zM14 6h6v12h-6zM10 9h4M10 15h4"/>',
    data:'<path d="M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 16h6"/>',
    export:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
    nodes:'<circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="m7 12 10-7M7 12l10 7"/>',
    alert:'<path d="M12 3 2.5 20h19L12 3zM12 9v4m0 3v1"/>',
    check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    play:'<path d="m8 5 12 7-12 7z"/>',
    reset:'<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',
    upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 17v3h16v-3"/>'
  };
  const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[n]||''}</svg>`;
  const pages = [['replay','재생 작업실'],['maps','주소표 비교'],['data','입력 자료'],['export','검증 내보내기']];
  const status = {pass:'일치',fail:'불일치',review:'확인 필요'};
  const fieldName = {table:'영역',address:'주소',type:'자료형',scale:'배율',byteOrder:'바이트 순서',wordOrder:'워드 순서',unit:'단위'};
  let data = E.clone(globalThis.REGI_SAMPLE), applied = new Set(), selected = 0, page = 'replay', sample = true, draft = '', toastTimer;
  const format = v => v === undefined || !Number.isFinite(v) ? '—' : (v !== 0 && (Math.abs(v) < 0.0001 || Math.abs(v) >= 1e8) ? v.toExponential(3) : Number(v.toPrecision(8)).toLocaleString('ko-KR',{maximumFractionDigits:6}));
  const value = (v,u) => v === undefined ? '—' : `${format(v)} ${esc(u)}`;
  const tag = s => `<span class="tag ${s}">${status[s]}</span>`;
  const result = () => E.compare(data, [...applied]);
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2600); };
  function download(name, text, type) {
    const url=URL.createObjectURL(new Blob([text],{type})); const a=document.createElement('a'); a.href=url; a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function head(eyebrow,title,desc,action='') {
    return `<div class="page-head"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${desc}</p></div>${action?`<div class="actions">${action}</div>`:''}</div>`;
  }
  const button = (action,label,ic='',primary=false,extra='') => `<button class="btn ${primary?'primary':''}" data-action="${action}" ${extra}>${ic?icon(ic):''}${label}</button>`;
  const metric = (label,n,ic,cls='') => `<div class="metric"><span class="metric-icon ${cls}">${icon(ic)}</span><div><small>${label}</small><strong>${n}<span>개</span></strong></div></div>`;
  function trace(row) {
    const cfg=row.applied?row.proposed:row.config, res=row.result, color=res.status==='pass'?'#82e0c8':'#ffb680';
    const address=cfg ? `${cfg.table==='holding'?'HR':'IR'} ${cfg.address}` : '—';
    const words=res.words ? res.words.map(w=>'0x'+w.toString(16).toUpperCase().padStart(4,'0')).join(' · ') : '값 없음';
    const short = (s,n) => esc(String(s).length>n?String(s).slice(0,n-1)+'…':s);
    return `<div class="trace"><span class="trace-label">신호 재생 · 후보 자료</span><svg viewBox="0 0 680 216" role="img" aria-label="후보 레지스터에서 기존 화면 설정으로 전달되는 값">
      <defs><marker id="arr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 7 3.5 0 7z" fill="${color}"/></marker></defs>
      <path d="M164 111H242M424 111H494" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#arr)"/>
      <g><rect x="20" y="62" width="144" height="100" rx="10" fill="#203844" stroke="#577180"/><path d="M38 82h24v15H38zM42 102h16" stroke="#9ebac2" fill="none" stroke-width="2"/><text x="38" y="122" fill="#e3edef" font-size="13" font-weight="700">후보 설비 자료</text><text x="38" y="142" fill="#a9c0c8" font-size="11">${short(data.title,16)}</text></g>
      <g><rect x="243" y="53" width="181" height="117" rx="10" fill="#203844" stroke="#577180"/><text x="258" y="77" fill="#abc1c8" font-size="11">읽기 설정</text><text x="258" y="100" fill="#ecf6f4" font-size="18" font-weight="700" font-family="Consolas,monospace">${esc(address)}</text><text x="258" y="121" fill="#b5c9cf" font-size="11">${esc(cfg.type)} · ×${esc(cfg.scale)}</text><text x="258" y="146" fill="${color}" font-size="11" font-family="Consolas,monospace">${short(words,24)}</text></g>
      <g><rect x="495" y="62" width="165" height="100" rx="10" fill="#203844" stroke="${color}"/><text x="510" y="86" fill="#abc1c8" font-size="11">화면 표시값</text><text x="510" y="114" fill="${color}" font-size="20" font-weight="750">${short(value(res.value,row.unit),17)}</text><text x="510" y="141" fill="#b5c9cf" font-size="11">${status[res.status]} · ${short(row.label,10)}</text></g>
      </svg></div><div class="trace-foot"><span class="local-dot" style="background:${color}"></span>${esc(res.reason)} <span class="muted">· ${row.applied?'수정안':'기존 설정'} 적용 중</span></div>`;
  }
  function detail(row) {
    const p=row.proposed;
    return `<section class="panel"><div class="panel-head"><h2>선택 항목 검토</h2>${tag(row.result.status)}</div><div class="panel-body">
      <div class="detail-title"><strong>${esc(row.label)}</strong></div><dl class="detail-list">
      <div><dt>기대값</dt><dd>${value(row.expected,row.unit)}</dd></div>
      <div><dt>기준 자료</dt><dd>${value(row.before.value,row.unit)}</dd></div>
      <div><dt>현재 재생값</dt><dd>${value(row.result.value,row.unit)}</dd></div>
      <div><dt>기존 주소</dt><dd class="mono">${esc(row.config.table==='holding'?'HR':'IR')} ${row.config.address}</dd></div>
      <div><dt>후보 주소</dt><dd class="mono">${p?`${p.table==='holding'?'HR':'IR'} ${p.address}`:'—'}</dd></div>
      <div><dt>후보 해석값</dt><dd>${p?value(row.proposal.value,row.unit):'—'}</dd></div></dl>
      <details class="case-details" open><summary>조건별 재생 · ${row.cases.length}개</summary><div class="case-list">${row.cases.map(c=>`<div class="case-row"><strong>${esc(c.label)}</strong><span>기대 ${value(c.expected,row.unit)}</span><span>현재 ${value(c.current.value,row.unit)} ${tag(c.current.status)}</span><span>수정안 ${value(c.proposal.value,row.unit)} ${tag(c.proposal.status)}</span></div>`).join('')}</div></details>
      <div class="callout ${row.canApply?'':'warn'}"><strong>${row.applied?'수정안을 재생 중':row.canApply?'수정안 재생 가능':'수동 확인 필요'}</strong><p>${row.canApply?'후보 주소표의 설정으로 기대값을 다시 확인할 수 있습니다.':esc(row.proposal.reason||row.before.reason)}</p></div>
      ${button('toggle',row.applied?'기존 설정으로 되돌리기':'수정안으로 재생',row.applied?'reset':'play',true,`class="unused" ${row.canApply?'':'disabled'}` ).replace(' class="unused"','')}
      <p class="footnote">재생은 입력 자료 안에서만 실행됩니다. 설비에는 연결하지 않습니다.</p></div></section>`;
  }
  function renderReplay(r) {
    const row=r.rows[selected]||r.rows[0];
    const bad=r.rows.filter(x=>x.result.status!=='pass').length;
    return head('REPLAY WORKSPACE','설비 연동 재생','주소표 변경 뒤 화면이 읽는 값을 확인하고 수정안을 비교합니다.',button('all',applied.size?'수정안 초기화':'가능한 수정안 재생',applied.size?'reset':'play',true))+
      `<div class="project-line" style="margin:-6px 0 16px"><span class="tag ${sample?'sample':''}">${sample?'교육용 합성 자료':'가져온 자료'}</span><strong>${esc(data.title)}</strong><span>· 단일 장치 · ${r.rows[0].cases.length}개 조건</span></div>
      <div class="metrics">${metric('화면 연결',r.rows.length,'nodes')}${metric('검토 대상',bad,'alert',bad?'bad':'good')}${metric('일치',r.rows.length-bad,'check','good')}</div>
      <div class="workgrid"><div class="stack"><section class="panel"><div class="panel-head"><div><h2>신호 흐름</h2><p>목록에서 항목을 선택해 재생 결과를 확인하세요.</p></div><span class="tag">${row.applied?'수정안':'기존 설정'}</span></div>${trace(row)}</section>
      <section class="panel"><div class="panel-head"><div><h2>화면 연결 목록</h2><p>기본 조건의 값과 전체 조건의 판정</p></div><span class="tag">${r.rows.length}개</span></div><div class="table-wrap"><table><thead><tr><th>화면 항목</th><th>기대값</th><th>재생값</th><th>상태</th></tr></thead><tbody>
      ${r.rows.map((x,i)=>`<tr class="data-row ${i===selected?'selected':''}"><td><button class="row-btn ${i===selected?'selected':''}" data-select="${i}" aria-pressed="${i===selected}">${esc(x.label)}</button></td><td>${value(x.expected,x.unit)}</td><td>${value(x.result.value,x.unit)}</td><td>${tag(x.result.status)}</td></tr>`).join('')}</tbody></table></div></section></div>${detail(row)}</div>`;
  }
  function renderMaps(r) {
    return head('MAP COMPARISON','주소표 비교','기준과 후보의 연결 항목을 ID로 대응해 변경 필드를 표시합니다.')+
      `<section class="panel"><div class="panel-head"><h2>변경 목록</h2><span class="tag">${r.changed.length}개</span></div>${r.changed.length?`<div class="table-wrap"><table class="field-table"><thead><tr><th>항목 ID</th><th>변경</th><th>기준 주소</th><th>후보 주소</th><th>변경 필드</th></tr></thead><tbody>${r.changed.map(x=>`<tr><td class="mono">${esc(x.id)}</td><td>${{added:'추가',removed:'삭제',changed:'변경'}[x.kind]}</td><td>${x.before?`${esc(x.before.table)} ${x.before.address}`:'—'}</td><td>${x.after?`${esc(x.after.table)} ${x.after.address}`:'—'}</td><td>${x.differences.map(k=>esc(fieldName[k])).join(' · ')||'—'}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">변경된 항목이 없습니다.</div>'}</section><p class="footnote">주소는 0부터 시작하는 워드 오프셋입니다. 장치 설명서의 표기 방식은 별도로 확인하세요.</p>`;
  }
  function renderData() {
    if (!draft) draft=JSON.stringify(data,null,2);
    return head('INPUT DATA','입력 자료','JSON 또는 레지리플레이 CSV를 열고 검토 자료를 편집하세요.',button('sample','JSON 샘플','export')+button('sample-csv','CSV 샘플','export'))+
      `<section class="panel"><div class="panel-head"><h2>검토 자료 편집</h2><label class="btn file-label">${icon('upload')}파일 열기<input type="file" id="file-input" accept=".json,.csv,application/json,text/csv"></label></div><div class="panel-body"><div class="callout"><strong>입력 형식</strong><p>CSV 샘플은 표 계산 프로그램에서 편집할 수 있습니다. CSV를 열면 JSON으로 변환해 표시합니다. 주소표, 워드 값과 조건별 기대값을 확인하세요.</p></div><label class="field" for="editor">자료 JSON<textarea id="editor" class="editor" spellcheck="false">${esc(draft)}</textarea></label><p id="input-error" class="error" role="alert"></p><div class="actions">${button('load','자료 적용','check',true)}${button('reset-sample','샘플로 복원','reset')}</div></div></section>`;
  }
  function renderExport(r) {
    return head('EXPORT REVIEW','검증 내보내기','현재 재생 상태와 항목별 근거를 파일로 저장합니다.')+
      `<section class="panel"><div class="panel-head"><h2>내보낼 검토 결과</h2><span class="tag ${sample?'sample':''}">${sample?'교육용 합성 자료':'가져온 자료'}</span></div><div class="panel-body"><dl class="detail-list"><div><dt>작업</dt><dd>${esc(data.title)}</dd></div><div><dt>검토 항목</dt><dd>${r.rows.length}개</dd></div><div><dt>수정안 재생</dt><dd>${r.rows.filter(x=>x.applied).length}개</dd></div><div><dt>남은 검토</dt><dd>${r.rows.filter(x=>x.result.status!=='pass').length}개</dd></div></dl>
      <div class="report-grid"><div class="report-box"><h3>검토 기록 JSON</h3><p>기대값, 기준·후보 재생값, 수정안과 판정을 담습니다.</p>${button('json','JSON 저장','export',true)}</div><div class="report-box"><h3>항목별 CSV</h3><p>표 계산 프로그램에서 열 수 있는 요약입니다.</p>${button('csv','CSV 저장','export')}</div></div></div></section><p class="footnote">검토 기록은 장비 승인서로 사용할 수 없습니다. 실물 통신과 현장 조건은 별도 확인이 필요합니다.</p>`;
  }
  function render() {
    const r=result(); selected=Math.min(selected,r.rows.length-1);
    $('#nav').innerHTML=pages.map(([id,label])=>`<button class="nav-item ${page===id?'active':''}" data-page="${id}" ${page===id?'aria-current="page"':''}>${icon(id)}${label}</button>`).join('');
    $('#crumb-current').textContent=pages.find(x=>x[0]===page)[1];
    $('#main').innerHTML=({replay:renderReplay,maps:renderMaps,data:renderData,export:renderExport}[page])(r);
  }
  document.addEventListener('click',e=>{
    const nav=e.target.closest('[data-page]'); if(nav){page=nav.dataset.page;render();return;}
    const sel=e.target.closest('[data-select]'); if(sel){selected=Number(sel.dataset.select);render();return;}
    const a=e.target.closest('[data-action]'); if(!a)return;
    const r=result(), row=r.rows[selected];
    switch(a.dataset.action){
      case 'toggle': if(row.canApply){if(applied.has(row.id))applied.delete(row.id);else applied.add(row.id);render();toast('선택 항목을 다시 재생했습니다.');}break;
      case 'all': if(applied.size){applied.clear();toast('기존 설정으로 되돌렸습니다.');}else{r.rows.filter(x=>x.canApply).forEach(x=>applied.add(x.id));toast('가능한 수정안을 재생했습니다.');}render();break;
      case 'sample': download('regireplay-sample.json',JSON.stringify(globalThis.REGI_SAMPLE,null,2),'application/json');break;
      case 'sample-csv': download('regireplay-sample.csv',C.toCsv(globalThis.REGI_SAMPLE),'text/csv;charset=utf-8');break;
      case 'reset-sample': data=E.clone(globalThis.REGI_SAMPLE);applied.clear();selected=0;sample=true;draft=JSON.stringify(data,null,2);render();toast('샘플로 복원했습니다.');break;
      case 'load': try{const d=JSON.parse($('#editor').value);E.validate(d);data=d;applied.clear();selected=0;sample=false;draft=JSON.stringify(d,null,2);page='replay';render();toast('자료를 적용했습니다.');}catch(err){$('#input-error').textContent=err.message;}break;
      case 'json': download('regireplay-review.json',JSON.stringify({version:1,source:sample?'synthetic':'imported',title:data.title,generatedAt:new Date().toISOString(),...r},null,2),'application/json');break;
      case 'csv': {const safe=x=>{let s=String(x??'');if(/^[\s]*[=+@\-\t\r]/.test(s)&&typeof x!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const lines=[['항목','조건','기대값','기준값','재생값','단위','상태','수정안 적용'],...r.rows.flatMap(x=>x.cases.map(c=>[x.label,c.label,c.expected,c.before.value??'',c.result.value??'',x.unit,status[c.result.status],x.applied?'예':'아니요']))];download('regireplay-review.csv','\ufeff'+lines.map(x=>x.map(safe).join(',')).join('\r\n'),'text/csv;charset=utf-8');break;}
    }
  });
  document.addEventListener('input',e=>{if(e.target.id==='editor')draft=e.target.value;});
  document.addEventListener('change',async e=>{
    if(e.target.id!=='file-input'||!e.target.files[0])return;
    const f=e.target.files[0]; if(f.size>2_000_000){$('#input-error').textContent='2MB 이하 파일을 선택하세요.';return;}
    try{const text=await f.text();draft=/\.csv$/i.test(f.name)?JSON.stringify(C.fromCsv(text),null,2):text;$('#editor').value=draft;$('#input-error').textContent='';toast('파일을 열었습니다. 자료 적용을 눌러 검토하세요.');}catch(err){ $('#input-error').textContent=err.message||'파일을 읽지 못했습니다.'; }
  });
  render();
})();
