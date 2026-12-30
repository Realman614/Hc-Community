// Serve only the static web folder on this computer. Firebase runs in the browser.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const types={ico:'image/x-icon',png:'image/png',html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',woff:'font/woff',webp:'image/webp',txt:'text/plain'};
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0];
  const file=path==='/'?'/index.html':path;
  const type=types[file.split('.').pop()];
  if(!['GET','HEAD'].includes(req.method)||!type||!/^\/(?:modules\/|vendor\/firebase\/|assets\/|prints\/)?[a-zA-Z0-9_-]+\.[a-z]+$/.test(file)){
    res.writeHead(404).end();return;
  }
  try{
    const body=await readFile(new URL('../website'+file,import.meta.url));
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='GET'?body:undefined);
  }catch{res.writeHead(404).end();}
});
server.on('error',error=>{
  if(error.code==='EADDRINUSE')server.listen(0,'127.0.0.1');
  else throw error;
});
server.on('listening',()=>{
  const url='http://localhost:'+server.address().port+'/';
  console.log('HC Club is running at '+url);
  console.log('Leave this window open. Press Control-C to stop.');
  if(process.platform==='darwin')spawn('/usr/bin/open',[url],{stdio:'ignore'});
});
server.listen(Number(process.env.HC_PORT??8787),'127.0.0.1');
