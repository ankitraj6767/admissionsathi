import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBenchmarkOptions, median } from './measure-public-navigation.mjs';

test('benchmark accepts anonymous explicit origins and bounded sequential trials',()=>{
    assert.deepEqual(parseBenchmarkOptions(['--origin','https://example.invalid','--trials','2','--dwell-ms','0']),{origin:'https://example.invalid',trials:2,dwell:0,useProxy:false,proxyCertificate:false});
    assert.equal(parseBenchmarkOptions(['--origin','http://127.0.0.1:3000']).origin,'http://127.0.0.1:3000');
    for(const v of ['http://example.invalid','https://user:password@example.invalid','https://example.invalid/path','https://example.invalid/?q=a','https://example.invalid/#private'])assert.throws(()=>parseBenchmarkOptions(['--origin',v]));
    for(const opts of [['--trials','0'],['--trials','6'],['--dwell-ms','5001'],['--test-proxy-certificate'],['--origin','https://other.invalid'],['--unknown']])assert.throws(()=>parseBenchmarkOptions(['--origin','https://example.invalid',...opts]));
});
test('reports median of actual samples; missing data is not zero',()=>{
    assert.equal(median([]),null);
    assert.equal(median([975,86,328]),328);
    assert.equal(median([100,200]),150);
});
