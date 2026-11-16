"""Compare timestamped detector events with explicit reference events.
Never treats algorithm suggestions as ground truth. JSON only; no pickle/models.
"""
import argparse,json,math
from pathlib import Path

def event_valid(e):
    return isinstance(e,dict) and isinstance(e.get('time'),(int,float)) and not isinstance(e['time'],bool) and math.isfinite(e['time']) and e['time']>=0 and e.get('side') in ('left','right') and e.get('kind') in ('initial_contact','toe_off')

def match_events(predicted,reference,tolerance):
    # Order-preserving dynamic programming: maximize one-to-one matches, then
    # minimize total absolute timing error. Unmatched predictions remain false positives.
    p=sorted(predicted,key=lambda x:x['time']);r=sorted(reference,key=lambda x:x['time'])
    n,m=len(p),len(r);dp=[[None]*(m+1) for _ in range(n+1)];dp[0][0]=(0,0,'')
    for i in range(n+1):
        for j in range(m+1):
            if i==j==0:continue
            choices=[]
            if i:choices.append((dp[i-1][j][0],dp[i-1][j][1],'P'))
            if j:choices.append((dp[i][j-1][0],dp[i][j-1][1],'R'))
            if i and j and abs(p[i-1]['time']-r[j-1]['time'])<=tolerance+1e-12:
                count,cost,_=dp[i-1][j-1];choices.append((count+1,cost+abs(p[i-1]['time']-r[j-1]['time']),'M'))
            dp[i][j]=max(choices,key=lambda x:(x[0],-x[1]))
    pairs=[];i=n;j=m
    while i or j:
        move=dp[i][j][2]
        if move=='M':pairs.append((p[i-1]['time'],r[j-1]['time']));i-=1;j-=1
        elif move=='P':i-=1
        else:j-=1
    return list(reversed(pairs))

def evaluate(data):
    if data.get('schema')!='stride-lab.event-validation.v1':raise ValueError('Expected stride-lab.event-validation.v1')
    trials=data.get('trials',[])
    if not trials or len(trials)>200:raise ValueError('Provide 1–200 trials')
    tolerance=data.get('toleranceSeconds')
    if not isinstance(tolerance,(int,float)) or isinstance(tolerance,bool) or not math.isfinite(tolerance) or not 0<tolerance<=.2:raise ValueError('Tolerance must be >0 and <=0.2 seconds, specified before evaluation')
    result=[];seen=set()
    for t in trials:
        key=t.get('trialCode');runner=t.get('runnerCode')
        if not isinstance(key,str) or not key or key in seen or not isinstance(runner,str) or not runner:raise ValueError('Use unique trialCode and explicit pseudonymous runnerCode')
        seen.add(key)
        ref=t.get('reference',{});offset=ref.get('offsetToVideoSeconds')
        if ref.get('method') not in ('force','expert_video','synthetic') or not ref.get('reviewed') or not isinstance(offset,(int,float)) or isinstance(offset,bool) or not math.isfinite(offset):raise ValueError('Reference needs method, reviewed attestation and explicit reference-to-video clock offset')
        pred=t.get('predictedEvents',[]);refs=ref.get('events',[])
        if not pred and not refs:raise ValueError('An empty trial cannot provide detection evidence')
        if len(pred)>500 or len(refs)>500:raise ValueError('Maximum 500 events per stream per trial')
        if not all(event_valid(e) for e in pred+refs):raise ValueError('Invalid event; time/side/kind are required')
        refs=[dict(e,time=e['time']+offset) for e in refs]
        if any(e['time']<0 for e in refs):raise ValueError('Aligned reference timestamps must be nonnegative')
        pairs=[]
        for side in ('left','right'):
            for kind in ('initial_contact','toe_off'):
                matched=match_events([e for e in pred if e['side']==side and e['kind']==kind],[e for e in refs if e['side']==side and e['kind']==kind],tolerance)
                pairs.extend({'side':side,'kind':kind,'predictedTime':a,'referenceTime':b,'errorMs':(a-b)*1000} for a,b in matched)
        tp=len(pairs);fp=len(pred)-tp;fn=len(refs)-tp;errors=[p['errorMs'] for p in pairs]
        metrics={'tp':tp,'fp':fp,'fn':fn,'precision':tp/(tp+fp) if tp+fp else None,'recall':tp/(tp+fn) if tp+fn else None,'f1':2*tp/(2*tp+fp+fn) if 2*tp+fp+fn else None,'matchedMaeMs':sum(map(abs,errors))/tp if tp else None,'matchedBiasMs':sum(errors)/tp if tp else None,'matchedRmseMs':math.sqrt(sum(x*x for x in errors)/tp) if tp else None}
        result.append({'trialCode':key,'runnerCode':runner,'referenceMethod':ref['method'],'metrics':metrics,'matches':pairs})
    # Equal-runner weighting avoids a long trial dominating the headline.
    runners={}
    for r in result:runners.setdefault(r['runnerCode'],[]).append(r['metrics'])
    runner_metrics=[]
    for code,rows in runners.items():
        values={}
        for field in ('precision','recall','f1','matchedMaeMs','matchedBiasMs','matchedRmseMs'):
            xs=[r[field] for r in rows if r[field] is not None];values[field]=sum(xs)/len(xs) if xs else None
        runner_metrics.append({'runnerCode':code,**values})
    return {'schema':'stride-lab.event-evaluation.v1','toleranceSeconds':tolerance,'referenceMethods':sorted(set(r['referenceMethod'] for r in result)),'trialCount':len(result),'runnerCount':len(runners),'trials':result,'runnerMetrics':runner_metrics,'deploymentApproved':False,'limitations':['Reference reviewed is an attestation, not independent verification.','Timing error is conditional on matched events; inspect precision and recall together.','Synthetic references test software only. Expert video is not force-platform truth.','No clinical accuracy threshold is supplied by this evaluator. Set protocol before collecting test data.']}

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('input',type=Path);ap.add_argument('output',type=Path);args=ap.parse_args();data=json.loads(args.input.read_text());out=evaluate(data);args.output.write_text(json.dumps(out,indent=2));print(json.dumps({'trials':out['trialCount'],'runners':out['runnerCount'],'referenceMethods':out['referenceMethods'],'deploymentApproved':False}))
