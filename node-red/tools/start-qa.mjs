// Separate userDir prevents the editor/runtime from rewriting committed flows.
import { spawn } from 'node:child_process';
import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root=new URL('../',import.meta.url);
const runtime=new URL('../.runtime/qa/',import.meta.url);
await mkdir(runtime,{recursive:true});
await copyFile(new URL('flows.json',root),new URL('flows.json',runtime));
const child=spawn(process.execPath,[fileURLToPath(new URL('node_modules/node-red/red.js',root)),
  '-u',fileURLToPath(runtime),'-s',fileURLToPath(new URL('settings.js',root))],{
  cwd:fileURLToPath(root),stdio:'inherit',windowsHide:true,
  env:{...process.env,MQTT_HOST:'127.0.0.1',MQTT_PORT:'28870',NODE_RED_HOST:'127.0.0.1',NODE_RED_PORT:'1881',
    NODE_RED_FLOW_FILE:fileURLToPath(new URL('flows.json',runtime))}
});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('exit',code=>process.exit(code??1));
