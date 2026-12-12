/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Warm Paper Ink tokens (Anthropic / Cursor contract)
        paper: {
          DEFAULT: '#faf9f5',
          surface: '#ffffff',
          card: '#f0eee6'
        },
        // Terracotta accent (#c6613f) - used strictly for focal controls & brand cues
        primary: {
          50: '#fbf3ef',
          100: '#f5e2d9',
          200: '#eac3b2',
          300: '#dc9d83',
          400: '#d07d5c',
          500: '#c6613f',
          600: '#ad4f30',
          700: '#8e3f26',
          800: '#713320',
          900: '#5b2b1c',
          950: '#32150d'
        },
        // Warm paper ink neutrals
        gray: {
          50: '#faf9f5',
          100: '#f0eee6',
          200: '#e8e6dc',
          300: '#d5d2c6',
          400: '#a8a69d',
          500: '#87867f',
          600: '#5e5d59',
          700: '#3d3c39',
          800: '#262523',
          900: '#141413',
          950: '#0f0f0e'
        },
        accent: {
          50: '#faf9f5',
          100: '#f0eee6',
          200: '#e8e6dc',
          300: '#d5d2c6',
          400: '#a8a69d',
          500: '#87867f',
          600: '#5e5d59',
          700: '#3d3c39',
          800: '#262523',
          900: '#141413',
          950: '#0f0f0e'
        },
        // Warm Charcoal dark scale (#0f0f0e / #1f1e1d / #30302e)
        dark: {
          50: '#faf9f5',
          100: '#eae8e0',
          200: '#cfcdc4',
          300: '#b0aea5',
          400: '#87867f',
          500: '#66655f',
          600: '#42413e',
          700: '#30302e',
          800: '#1f1e1d',
          900: '#161615',
          950: '#0f0f0e'
        }
      },
      fontFamily: {
        serif: ['Georgia', '"Noto Serif SC"', '"Source Han Serif SC"', '"Songti SC"', 'serif'],
        sans: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Inter"',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'sans-serif'
        ],
        mono: [
          'ui-monospace',
          '"IBM Plex Mono"',
          '"Geist Mono"',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace'
        ]
      },
      boxShadow: {
        glass: '0 10px 28px -8px rgba(20, 20, 19, 0.12)',
        'glass-sm': '0 4px 14px -4px rgba(20, 20, 19, 0.08)',
        glow: 'none',
        'glow-lg': 'none',
        card: 'none',
        'card-hover': 'none',
        'inner-glow': 'none'
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-primary': 'linear-gradient(180deg, #c6613f 0%, #c6613f 100%)',
        'gradient-dark': 'linear-gradient(180deg, #1f1e1d 0%, #0f0f0e 100%)',
        'gradient-glass': 'none',
        'mesh-gradient': 'none'
      },
      animation: {
        'fade-in': 'fadeIn 0.16s ease-out',
        'slide-up': 'slideUp 0.16s ease-out',
        'slide-down': 'slideDown 0.16s ease-out',
        'slide-in-right': 'slideInRight 0.18s ease-out',
        'scale-in': 'scaleIn 0.15s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        shimmer: 'shimmer 2s linear infinite',
        glow: 'none'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' }
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.98)' },
          '100%': { opacity: '1', transform: 'scale(1)' }
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' }
        }
      },
      backdropBlur: {
        xs: '2px'
      },
      borderRadius: {
        '4xl': '2rem'
      }
    }
  },
  plugins: []
}
