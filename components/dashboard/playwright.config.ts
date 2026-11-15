import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'acceptance.spec.ts',workers:1,timeout:120000,expect:{timeout:20000},use:{channel:'msedge',headless:true},reporter:'list',outputDir:'C:/Users/Kurniawan/AppData/Local/hermes/cache/scratch/dashboard-playwright'});
