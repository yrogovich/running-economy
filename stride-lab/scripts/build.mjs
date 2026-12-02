import {build} from 'esbuild';
import {copyFileSync, readFileSync, writeFileSync} from 'node:fs';

await build({
  entryPoints:{'upload-ui':'src/upload.tsx','fit-activity':'src/fit-activity.js'},
  outdir:'dist/vendor', bundle:true, format:'esm', minify:true,
  define:{'process.env.NODE_ENV':'"production"'},
});
copyFileSync('node_modules/@garmin/fitsdk/LICENSE.txt', 'dist/vendor/GARMIN-FIT-LICENSE.txt');

const notices = [
  'src/ui/LICENSE.md',
  'node_modules/react/LICENSE', 'node_modules/react-dom/LICENSE', 'node_modules/scheduler/LICENSE',
  'node_modules/clsx/license', 'node_modules/tailwind-merge/LICENSE.md', 'node_modules/tailwindcss/LICENSE',
];
writeFileSync('dist/vendor/upload-ui-LICENSES.txt', notices.map(path =>
  path + '\n' + readFileSync(path, 'utf8')).join('\n'));
