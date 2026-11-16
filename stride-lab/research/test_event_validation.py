import unittest,copy
from event_validation import evaluate

def event(time,side='left',kind='initial_contact'):return {'time':time,'side':side,'kind':kind}
def trial(pred,ref,**extra):return {'trialCode':'t1','runnerCode':'r1','predictedEvents':pred,'reference':{'method':'synthetic','reviewed':True,'offsetToVideoSeconds':0,'events':ref},**extra}
def data(t):return {'schema':'stride-lab.event-validation.v1','toleranceSeconds':.033,'trials':[t]}
class EventTests(unittest.TestCase):
 def test_duplicates_are_false_positives(self):
  r=evaluate(data(trial([event(1),event(1.01)],[event(1)])))['trials'][0]['metrics'];self.assertEqual((r['tp'],r['fp'],r['fn']),(1,1,0));self.assertEqual(r['matchedMaeMs'],0)
 def test_side_and_kind_cannot_cross_match(self):
  r=evaluate(data(trial([event(1,'right'),event(1,kind='toe_off')],[event(1)])))['trials'][0]['metrics'];self.assertEqual((r['tp'],r['fp'],r['fn']),(0,2,1));self.assertIsNone(r['matchedMaeMs'])
 def test_alignment_and_signed_bias(self):
  t=trial([event(1.11)],[event(1)]);t['reference']['offsetToVideoSeconds']=.1;r=evaluate(data(t))['trials'][0]['metrics'];self.assertAlmostEqual(r['matchedBiasMs'],10)
 def test_missed_events_not_dropped(self):
  r=evaluate(data(trial([event(1)],[event(1),event(2)])))['trials'][0]['metrics'];self.assertEqual(r['recall'],.5);self.assertEqual(r['fn'],1)
 def test_missing_reference_attestation_is_rejected(self):
  t=trial([event(1)],[event(1)]);del t['reference']['offsetToVideoSeconds'];self.assertRaises(ValueError,evaluate,data(t))
 def test_participant_metrics_and_no_deployment_claim(self):
  d=data(trial([event(1)],[event(1)]));d['trials'].append(trial([], [event(1)],trialCode='t2',runnerCode='r2'));r=evaluate(d);self.assertEqual(r['runnerCount'],2);self.assertFalse(r['deploymentApproved'])

class MatchingEdgeTests(unittest.TestCase):
 def test_global_matching_does_not_lose_second_event_to_nearest_greedy_choice(self):
  t=trial([event(1.03),event(1.04)],[event(1),event(1.05)]);r=evaluate(data(t))['trials'][0]['metrics'];self.assertEqual(r['tp'],2)
 def test_negative_aligned_reference_is_rejected(self):
  t=trial([event(1)],[event(0)]);t['reference']['offsetToVideoSeconds']=-1;self.assertRaises(ValueError,evaluate,data(t))

if __name__=='__main__':unittest.main()
