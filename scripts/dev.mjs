import './build.mjs';
import { context } from 'esbuild';

const server = await context({});
const serve = port => server.serve({ host: '127.0.0.1', port, servedir: 'dist-dev' });
const { port } = await serve(Number(process.env.PORT || 4174)).catch(error => {
  if (process.env.PORT || !/in use|10048|only one usage|通常每个/i.test(error.message)) throw error;
  return serve(4175);
});
const url = 'http://127.0.0.1:' + port + '/';
const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
if (!response.ok || !(await response.text()).includes('Quorum')) throw new Error('Preview failed');
console.log('Quorum → ' + url);
