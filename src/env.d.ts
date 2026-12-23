/// <reference types="vite/client" />
declare module '*.css';
interface Window { claude?: { use: (name: string) => Promise<any>; hot?: any } }
