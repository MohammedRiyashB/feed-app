import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countPinnedPeers,
  extractCid,
  getPeerList,
  isHttpsUrl,
  parseContentRange,
  parseJsonStream,
  safeFileName,
} from '../lib.js';

test('parses a valid Content-Range header', () => {
  assert.deepEqual(parseContentRange('bytes 8388608-16777215/20000000'), {
    start: 8388608, end: 16777215, total: 20000000, length: 8388608,
  });
});

test('rejects malformed and out-of-order Content-Range headers', () => {
  assert.equal(parseContentRange('bytes 2-1/10'), null);
  assert.equal(parseContentRange('bytes 0-10/10'), null);
  assert.equal(parseContentRange('0-10/20'), null);
});

test('parses cluster JSON and newline-delimited responses', () => {
  assert.deepEqual(parseJsonStream('[{"id":"a"},{"id":"b"}]'), [{ id: 'a' }, { id: 'b' }]);
  assert.deepEqual(parseJsonStream('{"id":"a"}\n{"id":"b"}'), [{ id: 'a' }, { id: 'b' }]);
});

test('counts only confirmed pinned peers', () => {
  assert.equal(countPinnedPeers({
    peer_map: {
      a: { status: 'pinned' },
      b: { status: 'pinning' },
      c: { status: 'pinned' },
      d: { status: 'pin_error' },
    },
  }), 2);
});

test('extracts CID from Cluster add response', () => {
  assert.equal(extractCid([{ Name: 'clip.mp4', Hash: 'bafybeigdyrzt5sfp7udm7hu76uh7y26nf3w6y7d4v6w7x7m2q7w2x4q4y4' }]),
    'bafybeigdyrzt5sfp7udm7hu76uh7y26nf3w6y7d4v6w7x7m2q7w2x4q4y4');
  assert.equal(extractCid({ message: 'not a CID' }), null);
});

test('normalizes peer lists and filenames', () => {
  assert.equal(getPeerList({ peers: [{ id: 'a' }] }).length, 1);
  assert.equal(safeFileName('../../my video.mp4'), 'my video.mp4');
  assert.equal(safeFileName(''), 'reel-video');
});

test('requires HTTPS playback endpoints', () => {
  assert.equal(isHttpsUrl('https://media.example.com/ipfs'), true);
  assert.equal(isHttpsUrl('http://media.example.com/ipfs'), false);
});
