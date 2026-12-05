import * as T from "../../vendor/three.module.js";

// Arena plan ported from OpenFire's MIT-licensed Compound map.
// ZERO DISTANCE adaptation: sniper sightlines, rooftop layer, grapple mast,
// 8 purposeful jump pads, void edges, training/course data and bot navigation.

const C={floor:0x202a31,asphalt:0x2c3439,concrete:0x68747b,dark:0x3f494f,wall:0xc4b79f,wallDark:0x8b806f,center:0x655d79,roof:0x303d45,trim:0x84969d,teal:0x66d5ca,orange:0xe79b61,yellow:0xf0cf6f,red:0xc8665d,green:0x708f78};

function doorWall(w,x,z,axis,span,h,doorW,doorH,color){
  const t=.55,seg=(span-doorW)/2;
  if(axis==="z"){
    w.box(x,h/2,z-(doorW+seg)/2,t,h,seg,color);
    w.box(x,h/2,z+(doorW+seg)/2,t,h,seg,color);
    w.box(x,doorH+(h-doorH)/2,z,t,h-doorH,doorW,color);
  }else{
    w.box(x-(doorW+seg)/2,h/2,z,seg,h,t,color);
    w.box(x+(doorW+seg)/2,h/2,z,seg,h,t,color);
    w.box(x,doorH+(h-doorH)/2,z,doorW,h-doorH,t,color);
  }
}

function building(w,x,z,width,depth,h,door,color,accent){
  const hx=width/2,hz=depth/2,t=.55,dw=3.5,dh=Math.min(3,h-.7);
  door==="east"?doorWall(w,x+hx,z,"z",depth,h,dw,dh,color):w.box(x+hx,h/2,z,t,h,depth,color);
  door==="west"?doorWall(w,x-hx,z,"z",depth,h,dw,dh,color):w.box(x-hx,h/2,z,t,h,depth,color);
  door==="south"?doorWall(w,x,z+hz,"x",width,h,dw,dh,color):w.box(x,h/2,z+hz,width,h,t,color);
  door==="north"?doorWall(w,x,z-hz,"x",width,h,dw,dh,color):w.box(x,h/2,z-hz,width,h,t,color);
  w.box(x,h+.18,z,width+.45,.36,depth+.45,C.roof);
  w.box(x,h+.55,z-hz+.25,width+.25,.72,.34,C.trim); w.box(x,h+.55,z+hz-.25,width+.25,.72,.34,C.trim);
  w.box(x-hx+.25,h+.55,z,.34,.72,depth-.35,C.trim); w.box(x+hx-.25,h+.55,z,.34,.72,depth-.35,C.trim);
  w.box(x-2.1,h+.78,z+1.4,2.1,1.2,1.7,C.dark); w.box(x+2.7,h+.58,z-1.8,1.35,.8,1.35,accent);
  w.node(x,.05,z,"COVER"); w.node(x,h+.42,z,"HIGH_GROUND");
  const fx=door==="east"?x+hx+.02:door==="west"?x-hx-.02:x;
  const fz=door==="south"?z+hz+.02:door==="north"?z-hz-.02:z;
  w.box(fx,h-.6,fz,door==="east"||door==="west"?.05:3.2,.8,door==="east"||door==="west"?3.2:.05,accent,false);
}

function stairs(w,x,z,dx,dz,steps,rise,width,depth,color=C.concrete){
  for(let i=0;i<steps;i++){
    const h=(i+1)*rise,px=x+dx*i,pz=z+dz*i;
    w.box(px,h/2,pz,width,h,depth,color);
    if(i%3===0||i===steps-1)w.node(px,h+.04,pz,"HIGH_GROUND");
  }
}

function cover(w,x,z,rot=0,accent=C.green){
  const side=Math.abs(Math.sin(rot))>.5,sx=side?1.55:4.25,sz=side?4.25:1.55;
  w.box(x,.9,z,sx,1.8,sz,C.dark); w.box(x,1.86,z,sx*.76,.12,sz*.76,accent,false); w.node(x,.05,z,"COVER");
}

function crates(w,x,z,levels=1,accent=C.orange){
  for(let i=0;i<levels;i++)w.box(x,.7+i*1.42,z,1.45,1.36,1.45,i%2?C.wallDark:accent);
  w.node(x,levels*1.42+.04,z,levels>1?"HIGH_GROUND":"COVER");
}

function padVisuals(w){
  const geo=new T.TorusGeometry(1.16,.065,6,28),mat=new T.MeshBasicMaterial({color:C.teal}),coreMat=new T.MeshBasicMaterial({color:C.yellow});
  for(const p of w.pads){
    const ring=new T.Mesh(geo,mat); ring.rotation.x=-Math.PI/2; ring.position.set(p.x,p.y+.18,p.z); w.root.add(ring);
    const core=new T.Mesh(new T.CylinderGeometry(.28,.5,.13,12),coreMat); core.position.set(p.x,p.y+.1,p.z); w.root.add(core);
    w.animated.push({mesh:ring,type:"pad",base:p.y+.18,offset:p.x+p.z});
  }
}

function skyline(w){
  const geo=new T.BoxGeometry(1,1,1),mat=new T.MeshLambertMaterial({color:0x273945}),city=new T.InstancedMesh(geo,mat,44),d=new T.Object3D();
  for(let i=0;i<44;i++){
    const a=i/44*Math.PI*2,r=75+(i%5)*8; d.position.set(Math.sin(a)*r,4+(i%7)*1.5,Math.cos(a)*r);
    d.scale.set(3+(i%4),8+(i%8)*2.2,3+((i+2)%4)); d.rotation.y=a; d.updateMatrix(); city.setMatrixAt(i,d.matrix);
  }
  city.userData.maxCount=44; w.root.add(city); w.decor.push(city);
}

function laneMarks(w){
  const marks=new T.InstancedMesh(w.sharedGeo,w.material(0xd7c46b),40),d=new T.Object3D();
  for(let i=0;i<40;i++){
    const vertical=i<20,n=vertical?i:i-20;
    d.position.set(vertical?-.1:-24+n*2.5,.04,vertical?-24+n*2.5:.1); d.scale.set(vertical?.12:.72,.02,vertical?.72:.12); d.updateMatrix(); marks.setMatrixAt(i,d.matrix);
  }
  marks.userData.maxCount=40; w.root.add(marks); w.stripes=marks;
}

function checkpointRings(w){
  const mat=new T.MeshBasicMaterial({color:C.teal});
  w.rings=w.checkpoints.map(c=>{const r=new T.Mesh(new T.TorusGeometry(1.25,.09,6,24),mat);r.position.copy(c.p);r.visible=false;w.root.add(r);return r;});
}

export function buildBreakwater(w){
  w.animated=[]; w.detailTextures=[]; w.detailGroup=new T.Group(); w.root.add(w.detailGroup);
  w.aiBounds={x:29,z:29}; w.spawnYaw=Math.PI*.75; w.courseYaw=-Math.PI/2; w.voidStartY=-2.5; w.voidSeconds=4; w.waterZones=[];

  w.box(0,-.55,0,60,1.1,60,C.floor);
  w.box(0,.012,0,13.5,.024,58,C.asphalt,false); w.box(0,.014,0,58,.024,13.5,C.asphalt,false);

  for(const [x,z,sx,sz] of [
    [-20,-29.3,18,1],[20,-29.3,18,1],[-20,29.3,18,1],[20,29.3,18,1],
    [-29.3,-20,1,18],[-29.3,20,1,18],[29.3,-20,1,18],[29.3,20,1,18]
  ])w.box(x,2.2,z,sx,4.4,sz,C.dark);
  for(const [x,z,sx,sz] of [[0,-29.1,10,.25],[0,29.1,10,.25],[-29.1,0,.25,10],[29.1,0,.25,10]])w.box(x,.22,z,sx,.44,sz,C.orange,false);

  building(w,-18,-18,14,12,4,"east",C.wall,C.teal);
  building(w,18,-18,14,12,4,"west",C.wall,C.orange);
  building(w,-18,18,14,12,4,"north",C.wall,C.red);
  building(w,18,18,14,12,4,"south",C.wall,C.yellow);
  building(w,0,0,12,12,5,"south",C.center,C.teal);

  stairs(w,10,6.6,-.36,0,12,.435,3,1.15,C.concrete);
  w.box(0,8.9,-.2,.72,7.2,.72,C.trim); w.box(0,12.25,-.2,8,.48,.7,C.trim);
  w.node(0,12.65,-.2,"GRAPPLE"); w.node(-3.2,12.65,-.2,"GRAPPLE"); w.node(3.2,12.65,-.2,"GRAPPLE");

  for(const [x,z,r,a] of [
    [0,-20,0,C.orange],[0,20,0,C.teal],[-20,0,Math.PI/2,C.red],[20,0,Math.PI/2,C.yellow],
    [-9,-9,Math.PI/2,C.teal],[9,9,Math.PI/2,C.orange],[-9,10,0,C.red],[9,-10,0,C.yellow]
  ])cover(w,x,z,r,a);

  for(const [x,z,l,a] of [
    [-24,-8,2,C.teal],[-10,-24,1,C.orange],[24,-8,2,C.orange],[10,-24,1,C.yellow],
    [-24,8,1,C.red],[-10,24,2,C.teal],[24,8,1,C.yellow],[10,24,2,C.red]
  ])crates(w,x,z,l,a);

  w.platform(-9,4.65,-18,4.5,3,C.roof); w.platform(9,4.65,-18,4.5,3,C.roof);
  w.platform(-9,4.65,18,4.5,3,C.roof); w.platform(9,4.65,18,4.5,3,C.roof);

  // 8 pads: four rooftop entries, two center entries and two risky cross-map rotations.
  w.box(-10,.12,-18,2.7,.24,2.7,C.teal); w.pad(-10,0,-18,-8.5,16,0,"NW ROOFTOP",new T.Vector3(-18,4.45,-18));
  w.box(10,.12,-18,2.7,.24,2.7,C.teal); w.pad(10,0,-18,8.5,16,0,"NE ROOFTOP",new T.Vector3(18,4.45,-18));
  w.box(-10,.12,18,2.7,.24,2.7,C.teal); w.pad(-10,0,18,-8.5,16,0,"SW ROOFTOP",new T.Vector3(-18,4.45,18));
  w.box(10,.12,18,2.7,.24,2.7,C.teal); w.pad(10,0,18,8.5,16,0,"SE ROOFTOP",new T.Vector3(18,4.45,18));
  w.box(0,.12,11,2.7,.24,2.7,C.teal); w.pad(0,0,11,0,17,-11.3,"CENTER ROOF",new T.Vector3(0,5.45,0));
  w.box(0,.12,-11,2.7,.24,2.7,C.teal); w.pad(0,0,-11,0,17,11.3,"CENTER ROOF",new T.Vector3(0,5.45,0));
  w.box(-25,.12,0,2.7,.24,2.7,C.teal); w.pad(-25,0,0,23,22,0,"EAST CROSS",new T.Vector3(17,.05,0));
  w.box(25,.12,0,2.7,.24,2.7,C.teal); w.pad(25,0,0,-23,22,0,"WEST CROSS",new T.Vector3(-17,.05,0));

  for(const [x,z] of [[-26,-26],[26,26],[-26,26],[26,-26],[0,-27],[0,27],[-27,0],[27,0],[-18,-18],[18,18]]){
    w.spawns.push(new T.Vector3(x,.06,z)); w.node(x,.06,z,"FLANK");
  }

  for(const x of [-24,-18,-12,-6,0,6,12,18,24])for(const z of [-24,-18,-12,-6,0,6,12,18,24]){
    const corner=Math.abs(x)>=12&&Math.abs(z)>=12&&Math.abs(x)<=24&&Math.abs(z)<=24,center=Math.abs(x)<=6&&Math.abs(z)<=6;
    if(!corner&&!center)w.node(x,.05,z,"PATROL");
  }
  for(const [x,z] of [[-18,-18],[18,-18],[-18,18],[18,18],[0,0],[-18,-10],[18,-10],[-18,10],[18,10],[18,24],[-10,-18],[10,-18],[-10,18],[10,18]])w.node(x,.05,z,"COVER");

  w.regions=[
    ["CENTRAL PLAZA",0,.1,8],["CENTER ROOF",0,5.45,0],["NORTHWEST ROOF",-18,4.45,-18],["NORTHEAST ROOF",18,4.45,-18],
    ["SOUTHWEST ROOF",-18,4.45,18],["SOUTHEAST ROOF",18,4.45,18],["WEST LANE",-22,.1,0],["EAST LANE",22,.1,0],["NORTH LANE",0,.1,-22],["SOUTH LANE",0,.1,22]
  ];

  w.trainingSpawn=new T.Vector3(0,.08,26); w.trainingYaw=Math.PI;
  w.trainingTargets=[new T.Vector3(0,5.45,0),new T.Vector3(-18,4.45,-18),new T.Vector3(18,4.45,-18),new T.Vector3(-20,.08,0),new T.Vector3(20,.08,0),new T.Vector3(-18,4.45,18),new T.Vector3(18,4.45,18)];

  w.courseSpawn=new T.Vector3(-26,.08,26); w.courseYaw=-Math.PI/2;
  w.checkpoints=[
    {p:new T.Vector3(-18,1,24),label:"SPRINT / SOUTHWEST",action:"sprint"},
    {p:new T.Vector3(-10,1,18),label:"JUMP PAD / ROOFTOP",action:"jump"},
    {p:new T.Vector3(-18,4.9,-12),label:"DASH / ROOF GAP",action:"dash"},
    {p:new T.Vector3(0,12.65,-.2),label:"GRAPPLE / MAST",action:"grapple"},
    {p:new T.Vector3(18,4.9,18),label:"GLIDE / SOUTHEAST",action:"glide"},
    {p:new T.Vector3(25,1,0),label:"COMBO / CROSS PAD",action:"combo"}
  ];
  checkpointRings(w); laneMarks(w); padVisuals(w); skyline(w);
}

export function animateBreakwater(w,time,settings){
  for(const a of w.animated)if(a.type==="pad"){a.mesh.rotation.z=time*.85;a.mesh.position.y=a.base+Math.sin(time*2.4+a.offset)*.035;}
  if(w.detailGroup)w.detailGroup.visible=settings.effects;
}
