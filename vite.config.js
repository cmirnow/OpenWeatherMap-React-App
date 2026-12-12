import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    base: '/OpenWeatherMap-React-App/',

    plugins: [
        react({
            include: /\.(js|jsx|ts|tsx)$/
        })
    ],

    esbuild: {
        loader: 'jsx',
        include: /src\/.*\.js$/,
        exclude: []
    },

    optimizeDeps: {
        esbuildOptions: {
            loader: {
                '.js': 'jsx'
            }
        }
    }
});
