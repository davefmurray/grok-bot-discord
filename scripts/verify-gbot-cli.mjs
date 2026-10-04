import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {thinkGbot, runGbot} from '../src/gbot.js';
const bin = process.env.GBOT_SMOKE_BIN;
if (!bin) throw new Error('Set GBOT_SMOKE_BIN to the pinned gbot 0.12.0 executable');
const requests=[];
let sent=false;
const server=createServer(async(req,res)=>{
 let body='';for await(const part of req)body+=part;
 const input=JSON.parse(body);requests.push({path:req.url,input});
 let result;
 if(req.url==='/api/listAgents')result={agents:[{id:'bot-1',name:'Fixture'}]};
 else if(req.url==='/api/sendPrompt'){sent=true;result={messageId:'m1'};}
 else if(req.url==='/api/getAgentTranscriptTail')result={entries:sent?[{id:'m1',kind:'message',requestId:'run1',content:'input'},{id:'other',kind:'send-message',requestId:'other-run',message:{type:'text',content:'WRONG'}},{id:'reply1',kind:'send-message',requestId:'run1',message:{type:'text',content:'CORRELATED_OK'}}]:[]};
 else {res.writeHead(404);res.end('{}');return;}
 res.setHeader('content-type','application/json');res.end(JSON.stringify(result));
});
server.listen(0,'127.0.0.1');await once(server,'listening');
process.env.GROK_BOT_GATEWAY_URL=`http://127.0.0.1:${server.address().port}`;
process.env.GROK_BOT_GATEWAY_TOKEN='test-fixture-only';
process.env.GROK_BOT_ALLOW_LOCAL_GATEWAY='1';
process.env.GROK_BOT_TEST='1';
try {
 console.log('CLI version:',await runGbot(bin,['--version'],10000));
 const out=await thinkGbot({gbot:{binary:bin,target:'bot-1',timeoutMs:20000,pollMs:250}},{messageId:'discord-1',authorId:'human',channelId:'channel',text:'Multiline\n  indented'});
 console.log('Adapter result:',JSON.stringify(out));
 console.log('Gateway methods:',requests.map(r=>r.path));
 assert.match(out.text,/CORRELATED_OK/);assert.doesNotMatch(out.text,/WRONG/);
 assert.equal(requests.filter(r=>r.path==='/api/sendPrompt').length,1);
 assert.ok(requests.find(r=>r.path==='/api/sendPrompt').input.prompt.endsWith('Multiline\n  indented'));
 console.log('PASS: published CLI 0.12.0 + adapter + loopback-only mock gateway.');
}finally{server.closeAllConnections();server.close();}
