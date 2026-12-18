import { readFile, writeFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { register } from 'tsx/esm/api';

const unregister = register({ tsconfig: './tsconfig.app.json' });
const { HomeLead } = await import('../src/pages/public/HomeLead.tsx');
const { homeArt, homeArtSources } = await import('../src/pages/public/home-art.ts');
const { homeDataPath } = await import('../shared/home-data.ts');
const artwork = createElement('img', {
  ...homeArt,
  srcSet: homeArtSources.map(source => source.src + ' ' + source.width + 'w').join(', '),
});
const markup = renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(HomeLead, { artwork })));
await unregister();

const [app, tokens, homeStyles, starterStyles] = await Promise.all([
  readFile('dist/index.html', 'utf8'),
  readFile('tokens.css', 'utf8'),
  readFile('src/pages/public/home-page.css', 'utf8'),
  readFile('scripts/home-starter.css', 'utf8'),
]);

const preload = markup.match(/^(?:<link\b[^>]*\/>)+/)?.[0] ?? '';
const lead = markup.slice(preload.length);
const starter = `
  <div data-home-starter>
    <header class="home-starter-header">
      <div>
        <a class="home-starter-brand" href="/">
          <img src="/logo-abu-haidar-112.webp" width="44" height="44" alt="" />
          <span><strong>Kajian Abu Haidar</strong><small>Ruang belajar bersama</small></span>
        </a>
        <nav aria-label="Navigasi utama">
          <a href="/" aria-current="page">Beranda</a>
          <a href="/programs">Program</a>
          <a href="/schedules">Jadwal</a>
          <a href="/venues">Lokasi</a>
          <a href="/speaker">Pemateri</a>
        </nav>
        <a class="home-starter-login" href="/login">Masuk</a>
      </div>
    </header>
    <main class="home-page">${lead}</main>
  </div>
`;
const prefetch = '<script>if(location.pathname==="/"){window.homeDataRequest=fetch('
  + JSON.stringify(homeDataPath)
  + ',{credentials:"omit",signal:AbortSignal.timeout(15000)}).catch(()=>null)}</script>';
const deferredCss = '<link rel="stylesheet" data-home-stylesheet media="print" onload="this.media=\'all\'" onerror="this.media=\'all\'"';
const stylesheet = /<link rel="stylesheet"(?=[\s>])/g;
const root = '<div id="root"></div>';
const viewport = /<meta name="viewport"[^>]*>/;
if (!app.includes(root) || !app.match(stylesheet)?.length || !viewport.test(app)) {
  throw new Error('Template Vite tidak memiliki viewport, root aplikasi, atau stylesheet beranda.');
}

const styles = [tokens, homeStyles, starterStyles].join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const page = app.replace(stylesheet, deferredCss)
  .replace(viewport, tag => tag + preload + '<style>' + styles + '</style>' + prefetch)
  .replace(root, () => '<div id="root">' + starter + '</div>');

await Promise.all([writeFile('dist/app.html', app), writeFile('dist/index.html', page)]);
