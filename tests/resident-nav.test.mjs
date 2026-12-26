import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
test('resident destinations on home, menus and sitemap',()=>{
 for(const file of ['app/page.tsx','components/MobileMenu.tsx','components/MoreMenu.tsx','app/sitemap.ts'])
 for(const target of ['/properties','/alerts','/money','/development']) assert.ok(read(file,'utf8').includes(`"${target}"`),file+target);
});
test('home screen manifest points to real square PNGs',()=>{
 const manifest=JSON.parse(read('public/resident.webmanifest','utf8'));
 assert.equal(manifest.start_url,'/');assert.equal(manifest.display,'standalone');
 for(const n of [192,512]){const icon=manifest.icons.find(i=>i.sizes===`${n}x${n}`);const png=read('public'+icon.src);assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n)}
});
