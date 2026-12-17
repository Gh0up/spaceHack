import {assertPrivate} from './tunnel-private.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
export function privateCredential(file){assertPrivate(file);return JSON.parse(fs.readFileSync(file,'utf8'));}
export function saveCredential(file, result) {
  const temp = file + '.new-' + process.pid;
  const data = JSON.stringify(result, null, 2) + '\n';
  // Keep the exclusive, writable handle for fsync. Windows cannot flush a read-only handle.
  const fd = fs.openSync(temp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, data);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(temp, file);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    throw error;
  }
}
export async function exchange(origin,endpoint,body){
 let r;
 try { r=await fetch(origin+'/v1/tunnels/'+endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)}); }
 catch { throw Object.assign(Error('Credential exchange unavailable'),{retryable:true}); }
 let result;
 try { result=await r.json(); } catch { throw Object.assign(Error('Credential response incomplete'),{retryable:r.ok||r.status>=500}); }
 if(!r.ok)throw Object.assign(Error('Credential exchange refused: HTTP '+r.status),{retryable:(r.status>=500||r.status===408||r.status===429)&&result?.error?.code!=='TUNNEL_ROTATION_LIMIT'});
 return result;
}
export async function refreshCredential(file,saved,request=exchange){
 if(!saved.pendingRotationKey){saved={...saved,pendingRotationKey:randomBytes(32).toString('base64url')};saveCredential(file,saved);}
 // On a lost response/crash the same old token + independent key survives on disk.
 const result=await request(saved.origin,'refresh',{refreshToken:saved.refreshToken,rotationKey:saved.pendingRotationKey});
 const next={...result,origin:saved.origin};saveCredential(file,next);return next;
}
export function frpcConfig(device,folder,port){
 const t=device.transport;
 if(!device.transportReady||!t)throw Error('Transport is not enabled for this environment');
 if(port!==device.localPort||!Number.isInteger(port)||port<1024||port>65535)throw Error('Explicit local port must match enrolled device');
 if(Date.parse(t.validUntil)<=Date.now())throw Error('Transport assignment expired');
 if(t.leaseUrl){const lease=new URL(t.leaseUrl),origin=new URL(device.origin);
 if(lease.protocol!=='https:'||lease.username||lease.password||!lease.hostname.endsWith('.'+origin.hostname))throw Error('Invalid lease destination');}
 // Only loopback. Neither browser nor server can select a LAN/private host.
 const q=JSON.stringify;
 return `serverAddr=${q(t.serverAddr)}\nserverPort=${t.serverPort}\nuser=${q(t.user)}\nmetadatas.grant=${q(t.transportToken)}\nmetadatas.device=${q(device.deviceId)}\nmetadatas.generation=${q(String(device.generation))}\ntransport.tls.enable=true\ntransport.tls.serverName=${q(t.serverName)}\ntransport.tls.trustedCaFile=${q(path.join(folder,'ca.pem'))}\ntransport.heartbeatInterval=3\ntransport.heartbeatTimeout=12\nloginFailExit=false\n[[proxies]]\nname=${q(t.proxyName)}\ntype="tcp"\nlocalIP="127.0.0.1"\nlocalPort=${port}\nremotePort=${t.remotePort}\n`;
}
export async function supervise({cycle,disconnect,signal,wait=ms=>delay(ms,undefined,{signal}),now=()=>Date.now(),onRetry=()=>{}}){
 let failedAt,attempt=0;
 while(!signal.aborted){
  try{await cycle();failedAt=undefined;attempt=0;await wait(10000);}
  catch(error){
   await disconnect();
   if(signal.aborted)return;
   if(!error.retryable)throw error;
   failedAt??=now();
   const remaining=90000-(now()-failedAt);
   if(remaining<=0)throw Object.assign(Error('Reconnect budget exhausted; retry connect or enroll again if credentials expired'),{retryable:true});
   onRetry();
   try{await wait(Math.min(remaining,1000*2**Math.min(attempt++,4)));}catch(error){if(signal.aborted)return;throw error;}
  }
 }
}
export async function connect(file,origin,frpc,port){
 if(!frpc||!path.isAbsolute(frpc))throw Error('Pass the absolute path to the verified frpc binary');
 const lock=file+'.lock';const lockFd=fs.openSync(lock,'wx',0o600);fs.closeSync(lockFd);
 const controller=new AbortController(),stop=()=>controller.abort();
 let folder,child,exited,identity;
 async function disconnect(){
  if(!child)return;
  const current=child;child=undefined;current.kill('SIGTERM');
  const kill=setTimeout(()=>current.kill('SIGKILL'),2500);
  try{await exited;}finally{clearTimeout(kill);}
 }
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
 try{
  let saved=privateCredential(file);if(saved.origin!==origin)throw Error('Credential origin mismatch');
  frpcConfig(saved,path.dirname(file),port);
  folder=fs.mkdtempSync(path.join(path.dirname(file),'.space-agent-'));fs.chmodSync(folder,0o700);
  await supervise({signal:controller.signal,disconnect,onRetry:()=>console.error('Connection unavailable; transport stopped, retrying within 90 seconds.'),cycle:async()=>{
   saved=await refreshCredential(file,privateCredential(file));
   // An idempotently recovered reply may carry the old lease. Rotate forward before exposing traffic.
   if(Date.parse(saved.leaseExpiresAt)<=Date.now())saved=await refreshCredential(file,saved);
   const config=frpcConfig(saved,folder,port),nextIdentity=JSON.stringify(saved.transport);
   const t=saved.transport;
   if(t.leaseUrl){
    let r;try{r=await fetch(t.leaseUrl,{method:'POST',headers:{'x-space-device':saved.deviceId,'x-space-generation':String(saved.generation),'x-space-agent':t.transportToken},redirect:'error',signal:AbortSignal.timeout(5000)});}catch{throw Object.assign(Error('Lease unavailable'),{retryable:true});}
    await r.body?.cancel();if(!r.ok)throw Object.assign(Error('Lease refused'),{retryable:r.status>=500||r.status===429||r.status===408});
   }
   if(controller.signal.aborted)return;
   if(child&&(child.exitCode!==null||child.signalCode!==null||identity!==nextIdentity))await disconnect();
   if(!child){
    fs.writeFileSync(path.join(folder,'frpc.toml'),config,{mode:0o600});fs.writeFileSync(path.join(folder,'ca.pem'),saved.transport.caPem,{mode:0o600});
    child=spawn(frpc,['-c',path.join(folder,'frpc.toml')],{stdio:'ignore'});
    const current=child;
    exited=new Promise(resolve=>{current.once('error',resolve);current.once('exit',resolve);});
    await new Promise((resolve,reject)=>{current.once('spawn',resolve);current.once('error',()=>reject(Error('Cannot start verified frpc binary')));});
    identity=nextIdentity;
    console.log('Space transport started; local target 127.0.0.1:'+port+'. Device '+saved.deviceId+'.');
   }
  }});
 }finally{controller.abort();await disconnect();if(folder)fs.rmSync(folder,{recursive:true,force:true});fs.rmSync(lock,{force:true});process.removeListener('SIGTERM',stop);process.removeListener('SIGINT',stop);}
}
