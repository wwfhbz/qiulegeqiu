// 2.53.3 read-only: which API calls fail, how often, and why — from the API service's own log.
// Usage on the server:
//   sudo journalctl -u qiulegeqiu-api --since "3 days ago" -o cat | /opt/qiulegeqiu-api/node/bin/node deploy/diagnose-errors.mjs
// Prints counts per endpoint and status (ids replaced by :id) and, from 2.53.3 on, the refusal reasons. No IPs, ids or player data.
import {createInterface} from 'node:readline';
const paths=new Map(),statuses=new Map(),reasons=new Map();let lines=0,parsed=0;
const norm=p=>String(p||'').split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,':id');
const bump=(m,k)=>m.set(k,(m.get(k)||0)+1);
for await(const line of createInterface({input:process.stdin})){lines++;let j;try{j=JSON.parse(line.slice(line.indexOf('{')));}catch{continue;}parsed++;
 if(j.req&&j.reqId!==undefined)paths.set(j.reqId,`${j.req.method} ${norm(j.req.path||j.req.url)}`);
 if(j.msg==='接口拒绝')bump(reasons,`${paths.get(j.reqId)||'?'}  ${j.status}  ${j.reason}`);
 if(j.res&&j.res.statusCode!==undefined)bump(statuses,`${paths.get(j.reqId)||'?'}  ${j.res.statusCode}`);
 if(j.msg==='接口异常')bump(reasons,`${paths.get(j.reqId)||'?'}  503  服务器异常（看 err 字段）`);
}
const print=(title,m)=>{console.log('\n'+title);for(const [k,v] of [...m].sort((a,b)=>a[0].localeCompare(b[0])))console.log(String(v).padStart(7)+'  '+k);};
console.log(`日志行 ${lines}，可解析 ${parsed}`);
print('【每个接口的返回状态（次数  方法 路径  状态码）】',statuses);
const failed=new Map([...statuses].filter(([k])=>/\s[45]\d\d$/.test(k)));print('【其中失败的（4xx / 5xx）】',failed);
print('【拒绝原因（2.53.3 起才有）】',reasons);
