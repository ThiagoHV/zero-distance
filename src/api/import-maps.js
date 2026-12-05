const SOURCE="https://sb-7kg7mky7kqu5.vercel.run";
const FILES=[
  ["ionfall/station.glb","zero-distance/maps/station.glb",371672],
  ["ionfall/spire.glb","zero-distance/maps/spire.glb",2940236],
  ["ionfall/foundry.glb","zero-distance/maps/foundry.glb",2471404],
  ["openfire/compound.glb","zero-distance/maps/compound.glb",261516],
  ["openfire/arena.glb","zero-distance/maps/arena.glb",246860],
  ["openfire/facility.glb","zero-distance/maps/facility.glb",230352],
  ["openfire/highlands.glb","zero-distance/maps/highlands.glb",199296],
  ["openfire/warehouse.glb","zero-distance/maps/warehouse.glb",230932],
  ["openfire/ruins.glb","zero-distance/maps/ruins.glb",197540],
  ["openfire/wasteland.glb","zero-distance/maps/wasteland.glb",707124],
];
function storeId(token){const p=String(token||"").split("_");return p[3]||"";}
export default async function handler(req,res){
  if(req.method!=="POST")return res.status(405).json({error:"POST only"});
  const token=process.env.BLOB_READ_WRITE_TOKEN;
  if(!token)return res.status(500).json({error:"BLOB_READ_WRITE_TOKEN missing"});
  const sid=storeId(token);
  const out=[];
  try{
    for(const [sourcePath,dest,expected] of FILES){
      const src=await fetch(SOURCE+"/"+sourcePath,{cache:"no-store"});
      if(!src.ok)throw new Error("source "+sourcePath+" -> "+src.status);
      const body=await src.arrayBuffer();
      if(body.byteLength!==expected)throw new Error("size "+sourcePath+" expected "+expected+" got "+body.byteLength);
      const sig=new Uint8Array(body,0,4);
      if(sig[0]!==0x67||sig[1]!==0x6c||sig[2]!==0x54||sig[3]!==0x46)throw new Error("invalid glTF signature "+sourcePath);
      const requestId=sid+":"+Date.now()+":"+Math.random().toString(16).slice(2);
      const up=await fetch("https://vercel.com/api/blob/?pathname="+encodeURIComponent(dest),{
        method:"PUT",
        headers:{
          authorization:"Bearer "+token,
          "x-api-version":"13",
          "x-vercel-blob-store-id":sid,
          "x-api-blob-request-id":requestId,
          "x-api-blob-request-attempt":"0",
          "x-vercel-blob-access":"public",
          "x-add-random-suffix":"0",
          "x-allow-overwrite":"1",
          "x-content-type":"model/gltf-binary",
          "x-content-length":String(body.byteLength),
        },
        body,
      });
      const text=await up.text();
      if(!up.ok)throw new Error("blob "+dest+" -> "+up.status+" "+text.slice(0,300));
      const data=JSON.parse(text);
      out.push({sourcePath,dest,expected,url:data.url,etag:data.etag||null});
    }
    res.status(200).json({ok:true,files:out});
  }catch(error){
    res.status(500).json({ok:false,error:String(error?.message||error),files:out});
  }
}
