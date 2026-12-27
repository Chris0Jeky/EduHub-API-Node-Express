const test = require('node:test');
const assert = require('node:assert/strict');
const { api, listingCollection } = require('./helpers');

test('unchanged lesson catalogue has stable pages even when primary sort keys tie', async t => {
    // Simulate different scan orders for consecutive reads of the same records.
    const rows = ['b', 'a', 'c', 'd'].map(_id => ({ _id, topic: 'Art', price: 8 }));
    const lessons = listingCollection(rows);
    const request = await api(t, { lessons });
    for (const [sortBy, order, expected] of [
        ['topic', 'asc', ['a', 'b', 'c', 'd']], ['price', 'desc', ['d', 'c', 'b', 'a']]
    ]) {
        const ids = [];
        for (const page of [1, 2]) {
            const response = await request(`/api/lessons?sortBy=${sortBy}&order=${order}&limit=2&page=${page}`);
            assert.equal(response.status, 200);
            ids.push(...response.body.data.lessons.map(row => row._id));
            rows.reverse();
        }
        assert.deepEqual(ids, expected);
    }
});

test('unchanged orders have stable pages when the sort key ties', async t => {
    const rows = ['b', 'a', 'c', 'd'].map(_id => ({ _id, createdAt: 1 }));
    const request = await api(t, { orders: listingCollection(rows) });
    const ids = [];
    for (const page of [1, 2]) {
        const response = await request(`/api/orders?limit=2&page=${page}`);
        assert.equal(response.status, 200);
        ids.push(...response.body.data.orders.map(row => row._id));
        rows.reverse();
    }
    assert.deepEqual(ids, ['d', 'c', 'b', 'a']);
});
