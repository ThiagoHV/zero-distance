import * as T from "../../vendor/three.module.js";

class TriangleSpatialCollider {
  constructor(geometry){
    this.geometry=geometry;
    this.pos=geometry.attributes.position;
    geometry.computeBoundingBox();
    this.bounds=geometry.boundingBox.clone();
    const size=this.bounds.getSize(new T.Vector3());
    this.cell=Math.max(2,Math.min(12,Math.max(size.x,size.z)/48));
    this.grid=new Map();
    this._ids=new Set();
    this._tri=new T.Triangle();
    this._a=new T.Vector3();this._b=new T.Vector3();this._c=new T.Vector3();
    this._closest=new T.Vector3();this._normal=new T.Vector3();
    this._ray=new T.Ray();this._hit=new T.Vector3();this._bestPoint=new T.Vector3();this._bestNormal=new T.Vector3();
    this.build();
  }
  key(x,z){return x+","+z;}
  cellX(x){return Math.floor(x/this.cell);}
  cellZ(z){return Math.floor(z/this.cell);}
  triAt(i){
    this._a.fromBufferAttribute(this.pos,i);
    this._b.fromBufferAttribute(this.pos,i+1);
    this._c.fromBufferAttribute(this.pos,i+2);
    this._tri.set(this._a,this._b,this._c);
    return this._tri;
  }
  build(){
    for(let i=0;i+2<this.pos.count;i+=3){
      this.triAt(i);
      const minX=Math.min(this._a.x,this._b.x,this._c.x),maxX=Math.max(this._a.x,this._b.x,this._c.x),
        minZ=Math.min(this._a.z,this._b.z,this._c.z),maxZ=Math.max(this._a.z,this._b.z,this._c.z);
      for(let x=this.cellX(minX);x<=this.cellX(maxX);x++)for(let z=this.cellZ(minZ);z<=this.cellZ(maxZ);z++){
        const k=this.key(x,z);if(!this.grid.has(k))this.grid.set(k,[]);this.grid.get(k).push(i);
      }
    }
  }
  query(minX,maxX,minZ,maxZ){
    this._ids.clear();
    for(let x=this.cellX(minX);x<=this.cellX(maxX);x++)for(let z=this.cellZ(minZ);z<=this.cellZ(maxZ);z++){
      const list=this.grid.get(this.key(x,z));if(list)for(const i of list)this._ids.add(i);
    }
    return this._ids;
  }
  raycast(origin,dir,max=200){
    const d=dir.clone().normalize();this._ray.set(origin,d);
    const step=Math.max(.35,this.cell*.45),steps=Math.max(1,Math.ceil(max/step));
    this._ids.clear();
    for(let n=0;n<=steps;n++){
      const t=Math.min(max,n*step),x=origin.x+d.x*t,z=origin.z+d.z*t,list=this.grid.get(this.key(this.cellX(x),this.cellZ(z)));
      if(list)for(const i of list)this._ids.add(i);
    }
    let best=max+1,found=false;
    for(const i of this._ids){
      const tri=this.triAt(i),p=this._ray.intersectTriangle(tri.a,tri.b,tri.c,false,this._hit);
      if(!p)continue;
      const dist=origin.distanceTo(p);
      if(dist<1e-5||dist>max||dist>=best)continue;
      best=dist;found=true;this._bestPoint.copy(p);tri.getNormal(this._bestNormal);
      if(this._bestNormal.dot(d)>0)this._bestNormal.negate();
    }
    return found?{point:this._bestPoint.clone(),distance:best,normal:this._bestNormal.clone(),object:null}:null;
  }
  resolveCapsule(pos,r,height,vel,surfSlide=false){
    const minX=pos.x-r-.03,maxX=pos.x+r+.03,minZ=pos.z-r-.03,maxZ=pos.z+r+.03;
    const ids=[...this.query(minX,maxX,minZ,maxZ)];
    let grounded=false,ceiling=false,correctionY=0,onSurfSlope=false;
    let surfNx=0,surfNy=0,surfNz=0;
    const centers=[
      new T.Vector3(pos.x,pos.y+r,pos.z),
      new T.Vector3(pos.x,pos.y+height*.5,pos.z),
      new T.Vector3(pos.x,pos.y+height-r,pos.z),
    ];
    for(let pass=0;pass<2;pass++){
      for(const i of ids){
        const tri=this.triAt(i);
        for(const center of centers){
          center.x=pos.x;center.z=pos.z;
          center.y=pos.y+(center===centers[0]?r:center===centers[1]?height*.5:height-r);
          tri.closestPointToPoint(center,this._closest);
          this._normal.copy(center).sub(this._closest);
          const d2=this._normal.lengthSq();
          if(d2>=r*r||d2<1e-12)continue;
          const d=Math.sqrt(d2),depth=r-d+1e-5;this._normal.multiplyScalar(1/d);
          const isSurfSlope=surfSlide&&this._normal.y>.12&&this._normal.y<.72;
          if(isSurfSlope){
            // Authentic Source Engine surf ramp (<45 deg normal.y < 0.72): zero-friction ClipVelocity slide without grounding
            pos.addScaledVector(this._normal,depth);
            const into=vel.dot(this._normal);if(into<0)vel.addScaledVector(this._normal,-into);
            onSurfSlope=true;
            surfNx=this._normal.x;surfNy=this._normal.y;surfNz=this._normal.z;
          }else if(this._normal.y>(surfSlide?.72:.52)){
            // Walkable floor/ramp: push purely vertically so uphill movement isn't pushed backward
            // and keep horizontal velocity intact.
            pos.y+=depth/this._normal.y;
            if(vel.y<0)vel.y=0;
            grounded=true;
            correctionY=Math.max(correctionY,this._normal.y);
          }else{
            pos.addScaledVector(this._normal,depth);
            const into=vel.dot(this._normal);if(into<0)vel.addScaledVector(this._normal,-into);
            if(this._normal.y>.35){grounded=true;correctionY=Math.max(correctionY,this._normal.y);}
            if(this._normal.y<-.45)ceiling=true;
          }
        }
      }
    }
    return {grounded,ceiling,correctionY,onSurfSlope,surfNormal:onSurfSlope?{x:surfNx,y:surfNy,z:surfNz}:null};
  }
  dispose(){this.grid.clear();this._ids.clear();}
}

export class Physics {
  constructor() {
    this.boxes = [];
    this.grid = new Map();
    this.cell = 8;
    this.candidates = new Set();
    this.triangleCollider=null;
    this.detailCollider=null;
    this.slopes=[];
    this.liftSlopes=[];
  }
  setTriangleCollider(geometry){
    this.triangleCollider?.dispose?.();
    this.triangleCollider=geometry?new TriangleSpatialCollider(geometry):null;
    return this.triangleCollider;
  }
  setDetailCollider(geometry){
    this.detailCollider?.dispose?.();
    this.detailCollider=geometry?new TriangleSpatialCollider(geometry):null;
    return this.detailCollider;
  }
  raycast(origin,dir,max=200){return this.triangleCollider?.raycast(origin,dir,max)||this.detailCollider?.raycast(origin,dir,max)||null;}
  addSlope(bottom,top,width){
    const a=bottom.clone(),b=top.clone(),h=new T.Vector3(b.x-a.x,0,b.z-a.z),len=h.length();
    if(len<.05)return null;
    const dir=h.multiplyScalar(1/len),side=new T.Vector3(-dir.z,0,dir.x);
    const slope={a,b,width,len,dir,side,rise:b.y-a.y};this.slopes.push(slope);return slope;
  }
  addLiftSlope(bottom,top,width){
    const a=bottom.clone(),b=top.clone(),h=new T.Vector3(b.x-a.x,0,b.z-a.z),len=h.length();
    if(len<.05)return null;
    const dir=h.multiplyScalar(1/len),side=new T.Vector3(-dir.z,0,dir.x);
    const slope={a,b,width,len,dir,side,rise:b.y-a.y};this.liftSlopes.push(slope);return slope;
  }
  liftSlopeHeightAt(pos,r=.34){
    let best=null;
    for(const s of this.liftSlopes){
      const dx=pos.x-s.a.x,dz=pos.z-s.a.z,t=dx*s.dir.x+dz*s.dir.z,lat=Math.abs(dx*s.side.x+dz*s.side.z);
      if(t<-r||t>s.len+r||lat>s.width*.5+r)continue;
      const u=Math.max(0,Math.min(1,t/s.len)),y=s.a.y+s.rise*u;
      if(best==null||y>best)best=y;
    }
    return best;
  }
  slopeHeightAt(pos,r=.34){
    let best=null;
    for(const s of this.slopes){
      const dx=pos.x-s.a.x,dz=pos.z-s.a.z,t=dx*s.dir.x+dz*s.dir.z,lat=Math.abs(dx*s.side.x+dz*s.side.z);
      if(t<-r*.65||t>s.len+r*.65||lat>s.width*.5+r*.55)continue;
      const u=Math.max(0,Math.min(1,t/s.len)),y=s.a.y+s.rise*u;
      if(best==null||y>best)best=y;
    }
    return best;
  }
  add(mesh) {
    mesh.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(mesh);
    this.boxes.push(b);
    for (let x = Math.floor(b.min.x / 8); x <= Math.floor(b.max.x / 8); x++)
      for (let z = Math.floor(b.min.z / 8); z <= Math.floor(b.max.z / 8); z++) {
        const k = x + "," + z;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(b);
      }
    return b;
  }
  query(p, r = 0.4) {
    this.candidates.clear();
    for (let x = Math.floor((p.x - r) / 8); x <= Math.floor((p.x + r) / 8); x++)
      for (let z = Math.floor((p.z - r) / 8); z <= Math.floor((p.z + r) / 8); z++) {
        const list = this.grid.get(x + "," + z);
        if (list) for (const b of list) this.candidates.add(b);
      }
    return this.candidates;
  }
  moveTriangles(a,dt){
    const steps=Math.max(1,Math.ceil((a.vel.length()*dt)/.18)),h=dt/steps,r=a.radius||.34,height=a.height||1.75;
    let landed=0;const wasGrounded=a.grounded;a.grounded=false;a.onSurfSlope=false;a.surfNormal=null;
    for(let i=0;i<steps;i++){
      const vy=a.vel.y,previousY=a.pos.y;a.pos.addScaledVector(a.vel,h);
      const hit=this.triangleCollider.resolveCapsule(a.pos,r,height,a.vel,!!a.surfSlide);
      if(hit.onSurfSlope){a.onSurfSlope=true;a.surfNormal=hit.surfNormal;}
      if(hit.grounded&&vy<=0){landed=Math.min(landed,vy);a.grounded=true;if(a.vel.y<0)a.vel.y=0;}
      if(hit.ceiling&&a.vel.y>0)a.vel.y=0;
      const slopeY=this.slopeHeightAt(a.pos,r);
      if(slopeY!=null&&a.vel.y<=1.5&&previousY>=slopeY-.35&&a.pos.y<=slopeY+.5){
        landed=Math.min(landed,vy);a.pos.y=slopeY;a.vel.y=0;a.grounded=true;
      }
      if(!a.grounded&&!a.onSurfSlope&&wasGrounded&&a.vel.y<=0.15){
        // Smooth ramp-down ground snap so descending slopes never stutters or bounces
        const downHit=this.triangleCollider.raycast(new T.Vector3(a.pos.x,a.pos.y+.25,a.pos.z),new T.Vector3(0,-1,0),.72);
        if(downHit&&downHit.normal?.y>(a.surfSlide?.72:.52)&&downHit.point.y<=a.pos.y+.05){
          a.pos.y=downHit.point.y;a.vel.y=0;a.grounded=true;
        }
      }
    }
    return landed;
  }
  move(a, dt) {
    if(this.triangleCollider)return this.moveTriangles(a,dt);
    const steps = Math.max(1, Math.ceil((a.vel.length() * dt) / 0.22)),
      h = dt / steps,
      r = a.radius || 0.34,
      height = a.height || 1.75;
    const supported = a.grounded;
    let landed = 0;
    a.grounded = false;
    for (let i = 0; i < steps; i++) {
      const previousY=a.pos.y;
      for (const axis of ["x", "z", "y"]) {
        if (Math.abs(a.vel[axis]) < 1e-9) continue;
        a.pos[axis] += a.vel[axis] * h;
        for (const b of this.query(a.pos, r)) {
          if (
            a.pos.x + r <= b.min.x + 1e-7 ||
            a.pos.x - r >= b.max.x - 1e-7 ||
            a.pos.z + r <= b.min.z + 1e-7 ||
            a.pos.z - r >= b.max.z - 1e-7 ||
            a.pos.y + height <= b.min.y + 1e-7 ||
            a.pos.y >= b.max.y - 1e-7
          ) continue;
          if (axis === "y") {
            if (a.vel.y <= 0) {
              landed = Math.min(landed, a.vel.y);
              a.pos.y = b.max.y;
              a.grounded = true;
            } else a.pos.y = b.min.y - height;
            a.vel.y = 0;
          } else {
            const rise = b.max.y - a.pos.y;
            if (supported && a.vel.y <= 0 && rise > 0 && rise <= 0.42) {
              const top = b.max.y;
              let clear = true;
              for (const ceiling of this.boxes) {
                if (ceiling === b) continue;
                if (
                  a.pos.x + r > ceiling.min.x + 1e-7 &&
                  a.pos.x - r < ceiling.max.x - 1e-7 &&
                  a.pos.z + r > ceiling.min.z + 1e-7 &&
                  a.pos.z - r < ceiling.max.z - 1e-7 &&
                  top + height > ceiling.min.y + 1e-7 &&
                  top < ceiling.max.y - 1e-7
                ) {clear = false;break;}
              }
              if (clear) {a.pos.y = top;a.grounded = true;continue;}
            }
            a.pos[axis] = a.vel[axis] > 0 ? b.min[axis] - r : b.max[axis] + r;
            a.vel[axis] = 0;
          }
        }
      }
      const slopeY=this.slopeHeightAt(a.pos,r);
      if(slopeY!=null&&a.vel.y<=1.5&&previousY>=slopeY-.35&&a.pos.y<=slopeY+.5){
        landed=Math.min(landed,a.vel.y);a.pos.y=slopeY;a.vel.y=0;a.grounded=true;
      }
      const liftY=this.liftSlopeHeightAt(a.pos,r);
      if(liftY!=null&&a.pos.y<liftY&&a.pos.y>=liftY-.75&&a.vel.y<=1.5){
        landed=Math.min(landed,a.vel.y);a.pos.y=liftY;if(a.vel.y<0)a.vel.y=0;a.grounded=true;
      }
      if(!a.grounded&&supported&&a.vel.y<=0.15&&this.detailCollider){
        const downHit=this.detailCollider.raycast(new T.Vector3(a.pos.x,a.pos.y+.25,a.pos.z),new T.Vector3(0,-1,0),.72);
        if(downHit&&downHit.normal?.y>.52&&downHit.point.y<=a.pos.y+.05){
          a.pos.y=downHit.point.y;a.vel.y=0;a.grounded=true;
        }
      }
      if(this.detailCollider){
        const vy=a.vel.y,hit=this.detailCollider.resolveCapsule(a.pos,r,height,a.vel);
        if(hit.grounded&&vy<=1.2){landed=Math.min(landed,vy);a.grounded=true;if(a.vel.y<0)a.vel.y=0;}
        if(hit.ceiling&&a.vel.y>0)a.vel.y=0;
      }
    }
    return landed;
  }
}