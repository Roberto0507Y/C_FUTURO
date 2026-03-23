import fs from  fs;

function patchFile(path, patchFn) {
  const before = fs.readFileSync(path, utf8);
  const after = patchFn(before);
  fs.writeFileSync(path, after, utf8);
  console.log(patched, path);
}

patchFile(client/src/pages/HomePage.tsx, (c) => {
  // Wider but not overly stretched on huge screens.
  c = c.replaceAll(
    'w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10',
    'w-full max-w-7xl 2xl:max-w-[1400px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10'
  );

  // Hero proportions.
  c = c.replace(
    'min-h-[calc(100vh-5rem)] py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-[0.9fr_1.7fr] gap-12 lg:gap-16 items-center',
    'min-h-[calc(100vh-5rem)] py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] gap-10 lg:gap-16 items-center'
  );

  // Badge polish.
  c = c.replace(
    'inline-flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-extrabold bg-white/80 text-gray-800 ring-1 ring-gray-200/70 shadow-sm backdrop-blur dark:bg-slate-900/60 dark:text-gray-200 dark:ring-white/10',
    'inline-flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-extrabold bg-white/80 text-gray-900 ring-1 ring-gray-200/70 shadow-[0_12px_40px_-28px_rgba(15,23,42,0.35)] backdrop-blur dark:bg-slate-900/60 dark:text-gray-100 dark:ring-white/10'
  );

  // Title width and rhythm.
  c = c.replace(
    'mt-7 text-4xl sm:text-6xl lg:text-[64px] font-extrabold tracking-tight leading-[1.02] text-gray-900 dark:text-gray-100 max-w-[20ch]',
    'mt-7 text-4xl sm:text-6xl lg:text-[64px] font-extrabold tracking-tight leading-[1.02] text-gray-900 dark:text-gray-100 max-w-[18ch]'
  );

  // Secondary button hover feedback.
  c = c.replace(
    'dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800 dark:focus-visible:ring-offset-slate-950',
    'dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800 dark:hover:ring-blue-500/20 dark:focus-visible:ring-offset-slate-950'
  );

  // Benefit cards: slightly more premium.
  c = c.replace(
    'h-full rounded-2xl bg-white/85 p-5 shadow-md ring-1 ring-gray-100/80 backdrop-blur transform-gpu transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:scale-[1.01] dark:bg-slate-900/70 dark:ring-white/10',
    'h-full rounded-2xl bg-white/85 p-5 shadow-[0_18px_50px_-38px_rgba(15,23,42,0.45)] ring-1 ring-gray-100/80 backdrop-blur transform-gpu transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:ring-blue-200/50 hover:scale-[1.01] dark:bg-slate-900/70 dark:ring-white/10 dark:hover:ring-blue-500/25'
  );

  // Hero carousel: more dominant.
  c = c.replace(
    'relative h-[380px] sm:h-[460px] lg:h-[540px] rounded-[28px] overflow-hidden shadow-[0_40px_120px_-70px_rgba(37,99,235,0.65)] ring-1 ring-black/5 dark:ring-white/10',
    'relative h-[420px] sm:h-[480px] lg:h-[540px] rounded-[30px] overflow-hidden shadow-[0_55px_160px_-88px_rgba(37,99,235,0.75)] ring-1 ring-black/5 dark:ring-white/10'
  );

  // Featured / Popular section backgrounds: softer and more editorial.
  c = c.replace(
    '<section className=py-20 bg-white/60 dark:bg-slate-900/40>',
    '<section className=py-20 bg-gradient-to-b from-white/70 via-[#f4f7fc]/70 to-white/50 dark:from-slate-950 dark:via-slate-900/40 dark:to-slate-950>'
  );

  // Category cards refinement.
  c = c.replace(
    'rounded-xl bg-white p-5 shadow-md ring-1 ring-gray-100 hover:shadow-xl hover:-translate-y-0.5 transition-all dark:bg-slate-900 dark:ring-white/10',
    'rounded-2xl bg-white/90 p-5 shadow-[0_18px_55px_-45px_rgba(15,23,42,0.45)] ring-1 ring-gray-100/80 hover:shadow-xl hover:-translate-y-0.5 hover:ring-blue-200/50 transition-all dark:bg-slate-900/70 dark:ring-white/10 dark:hover:ring-blue-500/25'
  );

  // Popular cards: rounder.
  c = c.replace(
    'rounded-xl bg-white shadow-md ring-1 ring-gray-100 overflow-hidden transform-gpu hover:-translate-y-1 hover:shadow-xl transition-all duration-300 dark:bg-slate-900 dark:ring-white/10',
    'rounded-2xl bg-white shadow-[0_22px_70px_-52px_rgba(15,23,42,0.5)] ring-1 ring-gray-100 overflow-hidden transform-gpu hover:-translate-y-1 hover:shadow-xl hover:ring-blue-200/50 transition-all duration-300 dark:bg-slate-900 dark:ring-white/10 dark:hover:ring-blue-500/25'
  );

  // Testimonials card: softer, more trustworthy.
  c = c.replace(
    'rounded-xl bg-white p-6 shadow-md ring-1 ring-gray-100 hover:shadow-xl transition-all dark:bg-slate-800 dark:ring-white/10',
    'rounded-2xl bg-white/90 p-6 shadow-[0_18px_60px_-48px_rgba(15,23,42,0.5)] ring-1 ring-gray-100/80 hover:shadow-xl hover:-translate-y-0.5 transition-all dark:bg-slate-900/70 dark:ring-white/10'
  );

  // CTA: slightly richer.
  c = c.replace(
    'rounded-2xl overflow-hidden bg-gradient-to-br from-blue-600 to-blue-500 shadow-md ring-1 ring-white/10',
    'rounded-[28px] overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-blue-500 shadow-[0_30px_120px_-80px_rgba(37,99,235,0.9)] ring-1 ring-white/15'
  );

  // Copy fixes (accents) for the homepage.
  c = c.replaceAll('Aprendizaje academico', 'Aprendizaje académico');
  c = c.replaceAll('matematicas', 'matemáticas');
  c = c.replaceAll('academico', 'académico');
  c = c.replaceAll('Catalogo', 'Catálogo');
  c = c.replaceAll('Areas de aprendizaje', 'Áreas de aprendizaje');
  c = c.replaceAll('area', 'área');
  c = c.replaceAll('Cursos mas populares', 'Cursos más populares');
  c = c.replaceAll('Aun no', 'Aún no');
  c = c.replaceAll('seleccion', 'selección');

  return c;
});

patchFile(client/src/components/Footer.tsx, (c) => {
  c = c.replaceAll('Â©', '©');
  c = c.replaceAll('academicos', 'académicos');
  c = c.replaceAll('matematicas', 'matemáticas');
  c = c.replaceAll('Areas', 'Áreas');
  return c;
});

patchFile(client/src/pages/HomePage.tsx, (c) => {
  // Featured card upgrades.
  c = c.replace(
    'group relative rounded-xl overflow-hidden bg-white shadow-md ring-1 ring-gray-100 transform-gpu transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:scale-[1.01] dark:bg-slate-800 dark:ring-white/10',
    'group relative rounded-2xl overflow-hidden bg-white shadow-[0_18px_60px_-48px_rgba(15,23,42,0.5)] ring-1 ring-gray-100 transform-gpu transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:ring-blue-200/50 hover:scale-[1.01] dark:bg-slate-900/70 dark:ring-white/10 dark:hover:ring-blue-500/25'
  );
  c = c.replace('      <div className=p-4>', '      <div className=p-5>');
  c = c.replace(
    'rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-extrabold shadow-sm hover:bg-blue-700 hover:shadow-md transition',
    'rounded-xl bg-blue-600 text-white px-4 py-2.5 text-sm font-extrabold shadow-sm hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all'
  );
  return c;
});

