const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { api, listingCollection } = require('./helpers');

test('list and detail fallback URLs resolve to a shipped lesson image', async t => {
    const id = '0123456789abcdef01234567';
    const lesson = { _id: id, topic: 'Sketching' };
    const specified = { _id: '0123456789abcdef01234568', topic: 'Sums', image: 'calculator_6454138.gif' };
    const lessons = { ...listingCollection([lesson, specified]), async findOne() { return lesson; } };
    const request = await api(t, { lessons });
    const list = await request('/api/lessons');
    const detail = await request('/api/lessons/' + id);
    assert.equal(list.status, 200);
    assert.equal(detail.status, 200);
    const fallback = list.body.data.lessons.find(item => item._id === id).imageUrl;
    assert.equal(fallback, '/images/default.gif');
    assert.equal(detail.body.data.lesson.imageUrl, fallback);
    assert.equal(list.body.data.lessons.find(item => item._id === specified._id).imageUrl, '/images/' + specified.image);
    const bytes = await fs.readFile(path.join(__dirname, '..', fallback));
    assert.match(bytes.subarray(0, 6).toString('ascii'), /^GIF8[79]a$/);
    assert.ok(bytes.readUInt16LE(6) > 1 && bytes.readUInt16LE(8) > 1);
});
