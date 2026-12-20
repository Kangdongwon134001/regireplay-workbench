"""Compare bundled sample maps with an independently obtained modbus-regmap checkout."""
import argparse, csv, json, os, subprocess, sys, tempfile
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument('--tool',required=True,help='Path to modbus_regmap.py')
parser.add_argument('--sample',default=str(Path(__file__).resolve().parents[1]/'sample.json'))
args=parser.parse_args()
tool=Path(args.tool).resolve()
data=json.loads(Path(args.sample).read_text(encoding='utf-8'))
types={'u16':'uint16','i16':'int16','u32':'uint32','i32':'int32','f32':'float32'}
def run(*arguments):
    p=subprocess.run([sys.executable,str(tool),*map(str,arguments)],capture_output=True,text=True,
                     encoding='utf-8',env={**os.environ,'PYTHONIOENCODING':'utf-8'})
    return {'exit':p.returncode,'stdout':p.stdout,'stderr':p.stderr}
with tempfile.TemporaryDirectory() as tmp:
    paths=[]
    for side in ('baseline','candidate'):
        path=Path(tmp)/(side+'.csv');paths.append(path)
        with path.open('w',encoding='utf-8',newline='') as f:
            writer=csv.writer(f);writer.writerow(['name','address','type','access','unit','description'])
            for p in data[side]['points']:
                writer.writerow([p['id'],p['address'],types[p['type']],'ro',p['unit'],
                    f"scale={p['scale']}; byte={p['byteOrder']}; word={p['wordOrder']}"])
    result={'baseline_validate':run('validate',paths[0]),'candidate_validate':run('validate',paths[1]),
            'diff':run('diff',*paths,'--json')}
    assert result['baseline_validate']['exit']==0 and result['candidate_validate']['exit']==0
    assert result['diff']['exit']==1  # the tool uses 1 for changed maps
    print(json.dumps(result,ensure_ascii=False,indent=2))
