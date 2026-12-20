"""Cross-check the JS decoder against Python struct on the bundled test vectors."""
import json, math, struct, subprocess, sys
from pathlib import Path

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path('outputs/regireplay').resolve()
d = json.loads((ROOT/'sample.json').read_text(encoding='utf-8'))
cmd = ['node','-e',"const fs=require('fs');const E=require(process.argv[1]);const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));process.stdout.write(JSON.stringify(E.compare(d,d.consumers.map(c=>c.id))));",str(ROOT/'engine.js'),str(ROOT/'sample.json')]
actual = json.loads(subprocess.check_output(cmd,encoding='utf-8'))
formats={'u16':'>H','i16':'>h','u32':'>I','i32':'>i','f32':'>f'}
def decode(words, p):
    source={(w['table'],w['address']):w['value'] for w in words}
    n=2 if p['type'] in ('u32','i32','f32') else 1
    parts=[source[(p['table'],p['address']+i)].to_bytes(2,'big') for i in range(n)]
    if p['byteOrder']=='BA': parts=[part[::-1] for part in parts]
    if n==2 and p['wordOrder']=='low': parts.reverse()
    return struct.unpack(formats[p['type']],b''.join(parts))[0]*p['scale']
cases=[('nominal',d['baseline']['words'],d['candidate']['words'],{c['id']:c['expected'] for c in d['consumers']})]
cases += [(c['id'],c['baselineWords'],c['candidateWords'],c['expected']) for c in d.get('cases',[])]
points={p['id']:p for p in d['candidate']['points']}
checks=[]
for i,consumer in enumerate(d['consumers']):
    for j,(case,base,other,expect) in enumerate(cases):
        observed=actual['rows'][i]['cases'][j]
        for field,words,spec in [('before',base,consumer),('current',other,consumer),('proposal',other,points[consumer['pointId']])]:
            independent=decode(words,spec)
            got=observed[field]['value']
            assert math.isclose(got,independent,rel_tol=1e-12,abs_tol=0), (consumer['id'],case,field,got,independent)
            if field in ('before','proposal'):
                assert abs(independent-expect[consumer['id']]) <= consumer['tolerance']
            checks.append({'consumer':consumer['id'],'case':case,'phase':field,'value':independent})
print(json.dumps({'result':'PASS','comparisons':len(checks),'values':checks},ensure_ascii=False,indent=2))
