'use strict';

// Copy this file into a separate app with Express and the tarball installed.
const express = require('express');
const assert = require('node:assert/strict');
const { SecurityEngine } = require('@security-by-default/node');
const app = express();
app.use(express.json());
app.use(new SecurityEngine().middleware());
app.post('/', (req, res) => res.sendStatus(204));

const server = app.listen(0, '127.0.0.1', async () => {
  try {
    for (const [message, expected] of [['hello', 204], ['<script>', 403]]) {
      const response = await fetch('http://127.0.0.1:' + server.address().port, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      assert.equal(response.status, expected);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      await response.text();
    }
    console.log('Express smoke test passed');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
