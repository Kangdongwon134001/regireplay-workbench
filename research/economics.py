"""Illustrative unit economics in KRW. All commercial inputs are assumptions."""
from dataclasses import dataclass, asdict
from math import ceil, floor
import json

@dataclass(frozen=True)
class Scenario:
    name: str
    price: int
    delivery_hours: float
    sales_hours: float
    variable: int

RATE = 30_000
FEE = .033
FIXED = 250_000
MONTHLY_HOURS = 80
MAINTENANCE_HOURS = 6
INITIAL = 3_600_000
SCENARIOS = [Scenario('stress',149000,5,2,10000),Scenario('base',199000,3,1,5000),
             Scenario('optimistic',249000,2,.5,5000)]

def calculate(s):
    fee = round(s.price * FEE)
    labor = round((s.delivery_hours+s.sales_hours)*RATE)
    contribution = s.price-fee-labor-s.variable
    capacity = floor((MONTHLY_HOURS-MAINTENANCE_HOURS)/(s.delivery_hours+s.sales_hours))
    be = ceil(FIXED/contribution) if contribution > 0 else None
    monthly = 8*contribution-FIXED
    return {**asdict(s),'fee':fee,'labor':labor,'contribution':contribution,'capacity':capacity,
            'break_even_jobs':be if be and be <= capacity else None,'profit_at_8':monthly,
            'simple_payback_months_at_8':round(INITIAL/monthly,2) if monthly > 0 else None}

def buyer(points, minutes=6, review_hours=1.5, price=199000):
    manual=points*minutes/60
    return {'points':points,'manual_hours':manual,'saved_hours':round(manual-review_hours,3),
            'value':round((manual-review_hours)*RATE),'net':round((manual-review_hours)*RATE-price)}

if __name__ == '__main__':
    results=[calculate(s) for s in SCENARIOS]
    assert results[0]['contribution']==-75917 and results[0]['break_even_jobs'] is None
    assert results[1]['contribution']==67433 and results[1]['break_even_jobs']==4
    assert results[1]['profit_at_8']==289464 and results[1]['capacity']==18
    assert results[2]['contribution']==160783 and results[2]['break_even_jobs']==2
    assert buyer(100)['net']==56000 and buyer(50)['net']==-94000
    print(json.dumps({'assumptions':{'hourly_rate':RATE,'fee_rate':FEE,'monthly_fixed':FIXED,
        'initial':INITIAL,'monthly_hours':MONTHLY_HOURS,'maintenance_hours':MAINTENANCE_HOURS},
        'scenarios':results,'buyers':[buyer(50),buyer(100)]},ensure_ascii=False,indent=2))
