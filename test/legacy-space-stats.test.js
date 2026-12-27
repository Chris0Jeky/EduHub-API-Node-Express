const test = require('node:test');
const assert = require('node:assert/strict');
const { api, listingCollection } = require('./helpers');

// Evaluate only the scalar operators used in the captured group accumulators.
// This checks the actual expressions sent by the route, not MongoDB itself.
function value(expression, row) {
    if (typeof expression === 'string' && expression.startsWith('$')) return row[expression.slice(1)];
    if (expression == null || typeof expression !== 'object') return expression;
    if ('$type' in expression) {
        const field = value(expression.$type, row);
        return field === undefined ? 'missing' : field === null ? 'null' : 'double';
    }
    if ('$eq' in expression) return value(expression.$eq[0], row) === value(expression.$eq[1], row);
    if ('$gt' in expression) return value(expression.$gt[0], row) > value(expression.$gt[1], row);
    if ('$cond' in expression) {
        const [condition, yes, no] = expression.$cond;
        return value(value(condition, row) ? yes : no, row);
    }
    assert.fail('unexpected expression: ' + JSON.stringify(expression));
}

test('overview and per-topic seat accumulators match mixed-version lesson detail semantics', async t => {
    const rows = [
        { topic: 'Art', space: 5 }, { topic: 'Art', spaces: 2 },
        { topic: 'Art', spaces: 0, space: 9 }, { topic: 'Art' },
        { topic: 'Art', spaces: null, space: 7 }
    ];
    const groups = [];
    const request = await api(t, { lessons: {
        aggregate(pipeline) {
            groups.push(pipeline.find(stage => stage.$group).$group);
            return { async toArray() { return []; } };
        }
    } });
    assert.equal((await request('/api/lessons/stats/overview')).status, 200);
    assert.equal(groups.length, 2);
    const contributions = expression => rows.map(row => value(expression, row) ?? 0);
    assert.deepEqual(contributions(groups[0].totalSpaces.$sum), [5, 2, 0, 0, 0]);
    assert.deepEqual(contributions(groups[0].lessonsWithSpaces.$sum), [1, 1, 0, 0, 0]);
    assert.deepEqual(contributions(groups[1].totalSpaces.$sum), [5, 2, 0, 0, 0]);
});

test('minSpaces does not match a full lesson through its stale legacy field', async t => {
    const lessons = listingCollection([
        { _id: 'full', topic: 'Art', spaces: 0, space: 9 },
        { _id: 'legacy', topic: 'Art', space: 5 },
        { _id: 'modern', topic: 'Art', spaces: 5 }
    ]);
    const request = await api(t, { lessons });
    const response = await request('/api/lessons?minSpaces=1');
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data.lessons.map(row => row._id), ['legacy', 'modern']);
    assert.equal(response.body.data.pagination.total, 2);
});
