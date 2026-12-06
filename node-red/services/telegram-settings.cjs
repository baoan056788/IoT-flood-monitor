const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');

function createTelegramSettings({file,enabled=false,demoEnabled=false}){
 let state={revision:0,enabled,demoEnabled}, storageError=null;
 const valid=value=>value&&typeof value.enabled==='boolean'&&typeof value.demoEnabled==='boolean';
 try{
  if(fs.existsSync(file)){
   const saved=JSON.parse(fs.readFileSync(file,'utf8'));
   if(!valid(saved)||!Number.isSafeInteger(saved.revision)||saved.revision<1)throw Error();
   state={revision:saved.revision,enabled:saved.enabled,demoEnabled:saved.demoEnabled};
  }
 }catch{storageError='INVALID_SETTINGS';state={revision:0,enabled:false,demoEnabled:false};}
 const snapshot=()=>({...state,storageError});
 return {snapshot,save(input){
  if(!valid(input)||Object.keys(input).some(key=>!['revision','enabled','demoEnabled'].includes(key)))return 'INVALID_SETTINGS';
  if(input.revision!==state.revision)return 'REVISION_CONFLICT';
  const updated={revision:state.revision+1,enabled:input.enabled,demoEnabled:input.demoEnabled};
  const temp=file+'.'+randomUUID()+'.tmp';
  try{
   fs.mkdirSync(path.dirname(file),{recursive:true});
   fs.writeFileSync(temp,JSON.stringify(updated)+'\n',{flag:'wx',mode:0o600});
   fs.renameSync(temp,file);
  }catch{return 'WRITE_FAILED';}
  finally{try{fs.rmSync(temp,{force:true});}catch{}}
  state=updated;
  storageError=null;
  return null;
 }};
}
module.exports={createTelegramSettings};
