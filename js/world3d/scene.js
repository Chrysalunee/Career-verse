// Optional Three.js city scene. Loads only when the player opens 3D Exploration.
export async function mountWorld3D(container,onSelect=()=>{}){
 const THREE=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
 const scene=new THREE.Scene();scene.background=new THREE.Color('#c9dce2');scene.fog=new THREE.Fog('#c9dce2',28,90);
 const camera=new THREE.PerspectiveCamera(55,container.clientWidth/Math.max(1,container.clientHeight),.1,120);
 camera.position.set(12,13,19);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(container.clientWidth,container.clientHeight);renderer.shadowMap.enabled=true;container.replaceChildren(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xffffff,0x8b9a9b,2));
 const sun=new THREE.DirectionalLight(0xffffff,2.1);sun.position.set(8,18,10);sun.castShadow=true;scene.add(sun);
 const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.82});
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(70,70),mat('#d7d5c8'));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
 const road=new THREE.Mesh(new THREE.BoxGeometry(70,.08,7),mat('#596b72'));road.position.y=.04;road.receiveShadow=true;scene.add(road);
 const buildings=[
  {id:'workplace',name:'Kantor Bersama',x:-9,z:-5,w:6,h:8,d:5,color:'#d5a88d'},
  {id:'learning',name:'Akademi',x:0,z:-10,w:6,h:6,d:5,color:'#9bb8c2'},
  {id:'mall',name:'Creative Mall',x:10,z:-5,w:7,h:5,d:6,color:'#d8c28e'},
  {id:'home',name:'Rumah',x:9,z:8,w:5,h:4,d:5,color:'#a9b99e'}
 ];
 const clickable=[];
 for(const b of buildings){const mesh=new THREE.Mesh(new THREE.BoxGeometry(b.w,b.h,b.d),mat(b.color));mesh.position.set(b.x,b.h/2,b.z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);clickable.push({mesh,id:b.id});const roof=new THREE.Mesh(new THREE.BoxGeometry(b.w+.3,.25,b.d+.3),mat('#f1e8d8'));roof.position.set(b.x,b.h+.12,b.z);scene.add(roof);
  for(let y=1.3;y<b.h-.5;y+=1.8)for(let x=-b.w/2+1;x<b.w/2-.2;x+=1.5){const win=new THREE.Mesh(new THREE.BoxGeometry(.65,.8,.08),mat('#e9e2ca'));win.position.set(b.x+x,y,b.z+b.d/2+.05);scene.add(win);}
 }
 const avatar=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(.48,.9,4,8),mat('#425e70'));body.position.y=1.1;avatar.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.34,16,12),mat('#d7a987'));head.position.y=1.95;avatar.add(head);avatar.position.set(0,0,5);scene.add(avatar);
 const keys={};const down=e=>{keys[e.key.toLowerCase()]=true;};const up=e=>{keys[e.key.toLowerCase()]=false;};window.addEventListener('keydown',down);window.addEventListener('keyup',up);
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();const click=e=>{const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(clickable.map(x=>x.mesh))[0];if(hit){const b=clickable.find(x=>x.mesh===hit.object);onSelect(b.id);}};
 renderer.domElement.addEventListener('click',click);
 let frame=0,alive=true;const resize=()=>{if(!container.isConnected)return;camera.aspect=container.clientWidth/Math.max(1,container.clientHeight);camera.updateProjectionMatrix();renderer.setSize(container.clientWidth,container.clientHeight);};window.addEventListener('resize',resize);
 function animate(){if(!alive)return;frame=requestAnimationFrame(animate);const v=.12;if(keys.w||keys.arrowup)avatar.position.z-=v;if(keys.s||keys.arrowdown)avatar.position.z+=v;if(keys.a||keys.arrowleft)avatar.position.x-=v;if(keys.d||keys.arrowright)avatar.position.x+=v;avatar.position.x=Math.max(-17,Math.min(17,avatar.position.x));avatar.position.z=Math.max(-17,Math.min(17,avatar.position.z));camera.position.x=avatar.position.x+12;camera.position.z=avatar.position.z+14;camera.lookAt(avatar.position.x,0,avatar.position.z);renderer.render(scene,camera);}
 animate();
 return ()=>{alive=false;cancelAnimationFrame(frame);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('resize',resize);renderer.domElement.removeEventListener('click',click);renderer.dispose();};
}
