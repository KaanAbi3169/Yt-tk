import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const [,,inp,out]=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const doc=await io.read(inp);
const map={Idle_Loop:'idle',Walk_Loop:'walk',Interact:'work',Idle_Torch_Loop:'inspect',Fixing_Kneeling:'repair',Push_Loop:'clean',Walk_Formal_Loop:'carry'};
for(const a of doc.getRoot().listAnimations()){const n=a.getName();if(map[n])a.setName(map[n]);else a.dispose();}
console.log(doc.getRoot().listAnimations().map(a=>a.getName()));await io.write(out,doc);
