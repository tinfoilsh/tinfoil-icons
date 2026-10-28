import typescript from '@rollup/plugin-typescript';

function build(input, name, banner) {
  return {
    input,
    output: [
      {
        file: `dist/${name}.js`,
        format: 'cjs',
        sourcemap: true,
        banner,
      },
      {
        file: `dist/${name}.esm.js`,
        format: 'esm',
        sourcemap: true,
        banner,
      },
    ],
    plugins: [
      typescript({
        tsconfig: './tsconfig.json',
        declaration: true,
        declarationDir: './dist',
      }),
    ],
    external: ['react'],
  };
}

export default [
  build('src/index.ts', 'index'),
  // Animated icons run effects in the browser, so they are a separate client
  // entry and the static icons stay usable in React Server Components.
  build('src/animated/index.ts', 'animated', "'use client';"),
];
