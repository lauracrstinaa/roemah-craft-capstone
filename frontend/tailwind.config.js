/** Token dari docs/style.json */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    screens: { sm: '360px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1440px' },
    extend: {
      colors: {
        wine: { 50: '#FDF2F6', 100: '#F9E6EC', 200: '#FCD7E3', 300: '#F2B3C7', 400: '#D9708F', 500: '#C0285A', 600: '#A70A3F', 700: '#8A0E37', 800: '#6B0A2A', 900: '#4B001A' },
        cream: { 100: '#FCFAF8', 200: '#F6F1EE', 300: '#EDE4E0' },
        plum: { 300: '#B8A4AF', 400: '#957F8B', 500: '#765D6D', 600: '#5C3C4E', 800: '#3A1A2A', 900: '#2A0A18' },
        line: { subtle: '#FAE7EE', DEFAULT: '#EDDAE1' },
        ok: { fg: '#22613D', bg: '#E4F2E9', icon: '#3C8C5C' },
        warn: { fg: '#8A5300', bg: '#FFF1D6', icon: '#D98E04' },
        bad: { fg: '#A3200F', bg: '#FDE8E7', icon: '#D92D20' },
        info: { fg: '#1F5596', bg: '#E3EEFA', icon: '#3478C6' },
      },
      fontFamily: {
        display: ['Fraunces', '"Gilda Display"', 'Georgia', 'serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { sm: '8px', md: '12px', lg: '16px', xl: '24px', '2xl': '32px' },
      boxShadow: {
        xs: '0 1px 2px rgba(75,0,26,.04)', sm: '0 2px 8px rgba(75,0,26,.06)',
        md: '0 8px 24px rgba(75,0,26,.08)', lg: '0 16px 40px rgba(75,0,26,.12)',
        ring: '0 0 0 3px rgba(192,40,90,.28)',
      },
    },
  },
  plugins: [],
};
