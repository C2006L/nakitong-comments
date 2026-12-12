const { createServer } = require('node:http');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const serverless = require('serverless-http');

function createHandler() {
  const Waline = require('@waline/vercel');
  return serverless(createServer(Waline({ env: 'netlify' })));
}

async function handleInWorker(event) {
  const worker = new Worker(__filename, {
    execArgv: ['--experimental-require-module'],
    workerData: event,
  });

  try {
    return await new Promise((resolve, reject) => {
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', (code) => reject(new Error('Waline worker exited (' + code + ')')));
    });
  } finally {
    await worker.terminate();
  }
}

if (isMainThread) {
  module.exports.handler = process.features.require_module ? createHandler() : handleInWorker;
} else {
  async function respond() {
    const result = await createHandler()(workerData);
    parentPort.postMessage(result);
  }

  void respond().catch((error) => {
    queueMicrotask(() => { throw error; });
  });
}
