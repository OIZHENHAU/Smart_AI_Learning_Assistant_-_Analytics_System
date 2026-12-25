import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, findRelevantChunks } from '../utils/TextChunker.js';

test('UT-05: 2500 words are split into chunks of at most 1000 words with 100 words overlapping', () => {
    const words = [];

    for (let i = 1; i <= 2500; i++) {
        words.push('w' + i);
    }

    const chunks = chunkText(words.join(' '), 1000, 100);

    assert.equal(chunks.length, 3);

    for (const chunk of chunks) {
        assert.ok(chunk.content.split(' ').length <= 1000);
    }

    //The last 100 words of chunk 1 are the first 100 words of chunk 2
    const firstChunkEnd = chunks[0].content.split(' ').slice(-100);
    const secondChunkStart = chunks[1].content.split(' ').slice(0, 100);
    assert.deepEqual(secondChunkStart, firstChunkEnd);

});

test('UT-06: The only chunk about the K-Means is ranked first.', () => {
    const chunks = [
        { id: 1, chunkIndex: 0, content: 'Linear regression predicts a number from input features.' },
        { id: 2, chunkIndex: 1, content: 'Decision trees split the data using simple rules.' },
        { id: 3, chunkIndex: 2, content: 'K-Means is a clustering algorithm that groups data into K-clusters.' },
        { id: 4, chunkIndex: 3, content: 'Neural networks are made of layers of connected neurons.' },
        { id: 5, chunkIndex: 4, content: 'Support vector machines find the best seperating lines.' }
    ];

    const result = findRelevantChunks(chunks, 'What is K-Means?', 3);

    assert.ok(result.length >= 1);
    assert.equal(result[0].id, 3);

});