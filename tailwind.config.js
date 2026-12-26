// Keepsake: cream paper, ink outlines, wine ticket stubs.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F8EEE2', card: '#FFFAF2', deep: '#F0E0D2', ink: '#2B2622', muted: '#6B6050',
        wine: '#6B1D2E', berry: '#9B2342', blush: '#F9C9D2', rule: '#C9B4A2', sage: '#7AA896',
        rose: '#D98A97', ticket: '#FFE9DC',
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['Lora', 'Georgia', 'serif'],
        hand: ['Caveat', 'cursive'],
      },
    },
  },
  plugins: [],
};
