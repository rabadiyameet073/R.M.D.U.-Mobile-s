/**
 * Tailwind is used only for the utility classes in the overlay components
 * (quiz, compare drawer, compare modal). `preflight` is off so Tailwind's CSS
 * reset never restyles the rest of the site, which is written in plain CSS.
 *
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {},
  },
  plugins: [],
};
