import test from 'node:test';
import assert from 'node:assert/strict';
import { GestureEngine, pinchMetrics } from '../js/gestures.js';

function hand({ index=.12, pinky=.9, ring=.9, handedness='Right' } = {}) {
  const points = Array.from({length:21},()=>({x:0,y:0,z:0}));
  points[0]={x:0,y:0,z:0};points[5]={x:-.5,y:0,z:0};points[17]={x:.5,y:0,z:0};
  points[4]={x:0,y:.2,z:0};points[8]={x:index,y:.2,z:0};points[20]={x:pinky,y:.2,z:0};points[16]={x:ring,y:.2,z:0};
  return {handedness,landmarks:points};
}

test('index pinch maps to walk',()=>{const engine=new GestureEngine();assert.equal(engine.update([hand({index:.1})]).gesture,'walk');});
test('little pinch maps to right turn',()=>{const engine=new GestureEngine();assert.equal(engine.update([hand({index:.9,pinky:.1})]).turn,1);});
test('ring pinch maps to left turn',()=>{const engine=new GestureEngine();assert.equal(engine.update([hand({index:.9,ring:.1})]).turn,-1);});
test('no hand immediately stops motion',()=>{const engine=new GestureEngine();engine.update([hand({index:.1})]);assert.equal(engine.update([]).gesture,null);});
test('hysteresis keeps gesture between press and release thresholds',()=>{const engine=new GestureEngine();engine.update([hand({index:.2})]);assert.equal(engine.update([hand({index:.4})]).gesture,'walk');assert.equal(engine.update([hand({index:.55})]).gesture,null);});
test('palm-normalized pinch metrics are finite',()=>{assert.ok(Number.isFinite(pinchMetrics(hand().landmarks).walk));});
test('multiple simultaneous pinches resolve deterministically',()=>{const engine=new GestureEngine();assert.equal(engine.update([hand({index:.1,pinky:.1})]).gesture,'walk');});
