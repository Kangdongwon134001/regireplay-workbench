(function(root, factory){
  const sample = factory();
  if(typeof module === 'object' && module.exports) module.exports = sample;
  else root.REGI_SAMPLE = sample;
})(globalThis, function(){
  const point = (id,address,type,scale,unit,wordOrder='high') => ({id,table:'holding',address,type,scale,byteOrder:'AB',wordOrder,unit});
  const old = [point('temperature',0,'i16',0.1,'°C'), point('pressure',2,'u16',0.01,'bar'), point('flow',4,'f32',1,'L/min'), point('level',6,'u16',0.1,'%')];
  const next = [point('humidity',0,'u16',0.1,'%'), point('temperature',10,'i16',0.1,'°C'), point('pressure',2,'u16',0.1,'bar'), point('flow',4,'f32',1,'L/min','low'), point('level',6,'u16',0.1,'%')];
  const words = obj => Object.entries(obj).map(([address,value])=>({table:'holding',address:Number(address),value}));
  const consumers = old.map((p,i)=>({...p,id:'hmi_'+p.id,pointId:p.id,label:['온도 표시','압력 표시','유량 표시','수위 표시'][i],expected:[24.5,3.2,10,68][i],tolerance:0.001}));
  const expected = values => Object.fromEntries(consumers.map((c,i)=>[c.id,values[i]]));
  return {version:1,title:'설비 A · 화면 연동 검토',baseline:{points:old,words:words({0:245,2:320,4:16672,5:0,6:680})},
    candidate:{points:next,words:words({0:620,2:32,4:0,5:16672,6:680,10:245})},
    consumers,cases:[
      {id:'low',label:'저부하',baselineWords:words({0:100,2:100,4:16416,5:0,6:100}),candidateWords:words({0:500,2:10,4:0,5:16416,6:100,10:100}),expected:expected([10,1,2.5,10])},
      {id:'high',label:'고부하',baselineWords:words({0:400,2:750,4:16800,5:0,6:900}),candidateWords:words({0:800,2:75,4:0,5:16800,6:900,10:400}),expected:expected([40,7.5,20,90])}
    ]};
});
