// 로컬 미리보기 서버: http://localhost:5178
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','docs');const T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8'};
http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)){s.writeHead(404);return s.end('404')}s.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(s)}).listen(process.env.PORT||5178,()=>console.log('http://localhost:'+(process.env.PORT||5178)));
