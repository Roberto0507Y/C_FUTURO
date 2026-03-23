export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      {/* Header */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-40 -right-40 h-[520px] w-[520px] rounded-full bg-blue-600/10 blur-3xl dark:bg-blue-500/10" />
          <div className="absolute -bottom-56 -left-56 h-[560px] w-[560px] rounded-full bg-slate-900/15 blur-3xl dark:bg-slate-800/25" />
        </div>

        <div className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <div className="py-20">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold ring-1 ring-gray-200 bg-white/80 text-gray-800 backdrop-blur dark:bg-slate-900/60 dark:text-gray-200 dark:ring-white/10">
                C.FUTURO
                <span className="h-1 w-1 rounded-full bg-blue-600" />
                Educacion basica
              </div>

              <h1 className="mt-6 text-3xl sm:text-5xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">
                Sobre nosotros
              </h1>

              <p className="mt-6 text-lg leading-relaxed text-gray-600 dark:text-gray-400">
                Una plataforma educativa digital enfocada en cursos fundamentales para fortalecer el aprendizaje academico.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              {/* Main content */}
              <div className="lg:col-span-2">
                <div className="rounded-2xl bg-white shadow-md ring-1 ring-gray-100 p-8 dark:bg-slate-900 dark:ring-white/10">
                  <div className="prose prose-slate max-w-none dark:prose-invert">
                    <p>
                      <strong>C.FUTURO</strong> es una plataforma educativa digital enfocada en ofrecer cursos fundamentales
                      para el aprendizaje academico, especialmente en areas esenciales como matematicas, lenguaje y
                      educacion basica.
                    </p>

                    <p>
                      Nuestro objetivo es brindar a estudiantes de todas las edades una forma clara, accesible y moderna de
                      aprender, fortaleciendo las bases del conocimiento que son necesarias para el crecimiento academico y
                      personal.
                    </p>

                    <p>
                      En <strong>C.FUTURO</strong> creemos que una educacion solida comienza con fundamentos bien aprendidos.
                      Por ello, desarrollamos cursos estructurados paso a paso, pensados para que cualquier persona pueda
                      comprender los conceptos con facilidad y avanzar a su propio ritmo.
                    </p>

                    <p>
                      Nuestra plataforma utiliza herramientas tecnologicas modernas para crear una experiencia de aprendizaje
                      simple, organizada y efectiva, permitiendo que los estudiantes se concentren en lo mas importante:
                      aprender y mejorar sus habilidades.
                    </p>

                    <p>
                      El nombre <strong>C.FUTURO</strong> refleja nuestra vision: ayudar a las personas a construir su futuro a
                      traves del conocimiento y la educacion.
                    </p>
                  </div>
                </div>
              </div>

              {/* Side cards */}
              <div className="space-y-6">
                <div className="rounded-2xl bg-white shadow-md ring-1 ring-gray-100 p-6 dark:bg-slate-900 dark:ring-white/10">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Nuestra mision</div>
                  <div className="mt-2 text-lg font-extrabold text-gray-900 dark:text-gray-200">
                    Aprender con claridad y confianza
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                    Ayudamos a estudiantes a reforzar sus bases academicas con cursos simples, ordenados y faciles de seguir.
                  </p>
                </div>

                <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white shadow-md ring-1 ring-white/10 p-6">
                  <div className="text-xs font-semibold uppercase tracking-wide text-white/80">Enfoque</div>
                  <div className="mt-2 text-lg font-extrabold">Fundamentos primero</div>
                  <ul className="mt-4 space-y-2 text-sm text-white/90">
                    <li className="flex items-start gap-2">
                      <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-white" />
                      Matematicas basicas
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-white" />
                      Lenguaje, lectura y escritura
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-white" />
                      Ciencias e historia basica
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl bg-white shadow-md ring-1 ring-gray-100 p-6 dark:bg-slate-900 dark:ring-white/10">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Experiencia</div>
                  <div className="mt-2 grid grid-cols-2 gap-4">
                    <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-800 dark:ring-white/10">
                      <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">Moderna</div>
                      <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-200">Tipo SaaS</div>
                    </div>
                    <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-800 dark:ring-white/10">
                      <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">Ordenada</div>
                      <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-200">Paso a paso</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CTA */}
            <div className="mt-14 rounded-2xl bg-white shadow-md ring-1 ring-gray-100 p-8 dark:bg-slate-900 dark:ring-white/10">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Listo para empezar</div>
                  <div className="mt-2 text-xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">
                    Explora cursos y construye tu futuro
                  </div>
                  <p className="mt-2 text-gray-600 dark:text-gray-400">
                    Ingresa al catalogo y encuentra cursos basicos que te ayuden a reforzar tus conocimientos.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <a
                    href="/courses"
                    className="inline-flex items-center justify-center rounded-xl bg-blue-600 text-white px-6 py-3 font-extrabold hover:bg-blue-700 transition"
                  >
                    Explorar cursos
                  </a>
                  <a
                    href="/register"
                    className="inline-flex items-center justify-center rounded-xl bg-white text-gray-900 px-6 py-3 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 transition dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-700"
                  >
                    Crear cuenta
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
