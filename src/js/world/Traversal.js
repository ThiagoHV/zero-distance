export function addTraversal(w) {
  // Exposed elevated anchors versus covered ground routes; all geometry has collision.
  for(const [x,z,h] of [[-30,-25,12],[-15,-28,16],[5,-25,17],[24,-22,14],[-29,15,13],[23,17,15]]) {
    w.box(x-3,h/2,z,0.65,h,0.65,0x294557);
    w.box(x+3,h/2,z,0.65,h,0.65,0x294557);
    w.box(x,h,z,7,0.5,1.5,0x3a6676);
    w.box(x,h+0.3,z,6.5,0.08,1.3,0x83dad0,false);
    w.box(x,h-3,z+2,3.8,0.4,3,0x294557);
  }
  for(const z of [-15,-8,-1,6]) {
    w.box(-42,2.8,z,5,0.35,5.5,0x253e4f);
    w.box(-44.4,1.4,z,0.3,2.8,5.5,0x314957);
    w.box(-39.6,1.4,z,0.3,2.8,3.2,0x314957);
  }
  // A fast, exposed stepping route on the east side.
  for(let j=0;j<5;j++) w.box(35,3+j*1.1,-25+j*7,4,0.45,4,0x34566b);
}
