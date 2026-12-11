import {defineConfig} from '@playwright/test';
const mvc=process.env.MOLDSTUDIO_MVC==='1';
const url=mvc?'http://127.0.0.1:5187':'http://127.0.0.1:4173';
export default defineConfig({testDir:'./browser-tests',timeout:120000,expect:{timeout:20000},workers:1,use:{baseURL:url,headless:true,launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']}},webServer:{command:mvc?'dotnet MoldStudio.Web.dll --urls http://127.0.0.1:5187':'npm run preview -- --host 127.0.0.1',cwd:mvc?(process.env.MOLDSTUDIO_PUBLISH_DIR||'../publish'):undefined,url,reuseExistingServer:!mvc&&!process.env.CI,timeout:60000,env:mvc?{ASPNETCORE_ENVIRONMENT:'Production'}:{}}});
