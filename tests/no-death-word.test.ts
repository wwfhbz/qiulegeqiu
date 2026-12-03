import {it,expect} from 'vitest';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
/** 2.38: player-facing code says 失败, never 死 (the nickname blocklist is data, not code). */
function files(dir:string):string[]{return readdirSync(dir).flatMap(n=>{const p=join(dir,n);return statSync(p).isDirectory()?files(p):/\.(ts|html|css)$/.test(n)?[p]:[];});}
it('游戏源码（网页、微信、共享、服务端）不出现「死」字',()=>{
 const hits=['src','shared','wechat-game/src','server/src'].flatMap(files).filter(f=>readFileSync(f,'utf8').includes('死'));
 expect(hits).toEqual([]);
});
