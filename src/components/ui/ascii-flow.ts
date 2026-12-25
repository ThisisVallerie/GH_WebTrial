// Screen-paint approach adapted from @reacthive's ASCII Fluid Field.
// RG stores flow velocity, B holds the lingering trail, A the fresh highlight.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0., 1.);
}`;

const common = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D field;
uniform vec2 size;
uniform vec2 tip;
uniform float time;
uniform float cell;
out vec4 color;
`;

const paint = common + `
uniform vec2 start;
uniform float dt;
uniform float radius;
uniform float speed;
uniform float down;
const float zero = 128./255.;
void main() {
  vec2 p = uv * size;
  vec2 path = tip - start;
  float t = clamp(dot(p-start,path) / max(dot(path,path),.001),0.,1.);
  vec2 offset = p - mix(start,tip,t);
  float brush = down * (1. - smoothstep(.04,1.,length(offset)/radius));

  // Advect the previous state through its own smoothed velocity.
  vec2 texel = 1./vec2(textureSize(field,0));
  vec2 dx = vec2(texel.x,0.), dy = vec2(0.,texel.y);
  vec4 avg = .25*(texture(field,uv+dx)+texture(field,uv-dx)
                 +texture(field,uv+dy)+texture(field,uv-dy));
  vec2 velocity = (avg.xy-zero)*cell*42.;
  vec2 q = p/(cell*4.5);
  vec2 curl = vec2(sin(q.y+time*2.1),cos(q.x-time*1.7));
  vec4 prev = texture(field,uv-(velocity+curl*cell*3.8)*dt/size);
  vec2 v = mix(prev.xy,avg.xy,min(.32,dt*10.))-zero;
  v *= exp(-dt*3.);
  vec2 direction = path / max(length(path),.01);
  float side = dot(offset,vec2(-direction.y,direction.x))/radius;
  vec2 spin = vec2(-offset.y,offset.x)/radius;
  v = mix(v, direction*.31-spin*side*.46, brush*speed*.78);
  vec2 dye = max(vec2(0.),prev.zw*exp(-dt*vec2(2.25,6.)) - dt*.035);
  float pulse = .92+.08*sin(time*2.6);
  dye = max(dye,vec2(brush*pulse,brush*(.28+.72*t)));
  color = vec4(zero+v,dye);
}`;

const render = common + `
uniform sampler2D atlas;
uniform float count;
uniform vec3 dim, red, bright;
float hash(vec2 p) {
  vec3 h = fract(p.xyx * .1031);
  h += dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
void main() {
  vec2 grid = vec2(uv.x,1.-uv.y)*size/cell;
  vec2 id = floor(grid);
  vec2 center = (id+.5)*cell;
  vec4 paint = texture(field,center/size);
  float seed = hash(id);
  if(paint.z<.025 || seed<.13) discard;
  float proximity = exp(-length(center-tip)/(cell*9.));
  float light = paint.z*(.64+.22*proximity)+paint.w*.28;
  float tick = floor(time*2.1+seed*8.);
  float symbol = floor(hash(id+tick*7.13)*count);
  vec2 local = fract(grid);
  float glyph = texture(atlas,vec2((symbol+local.x)/count,local.y)).a;
  vec3 ink = mix(dim,red,smoothstep(.02,.52,light));
  ink = mix(ink,bright,smoothstep(.63,1.,light));
  float alpha = glyph * smoothstep(.016,.29,light)*(.56+.44*light);
  color = vec4(ink*alpha,alpha);
}`;

export function createFlow(canvas: HTMLCanvasElement, chars: string, colors: string[]) {
  const gl = canvas.getContext("webgl2", {antialias:false, depth:false, alpha:true});
  if (!gl) return null;
  const dispose: (()=>void)[] = [];
  const destroy = () => dispose.splice(0).reverse().forEach(f=>f());

  function program(g: WebGL2RenderingContext, fragment: string) {
    const p = g.createProgram()!;
    dispose.push(()=>g.deleteProgram(p));
    for(const src of [vertex,fragment]) {
      const shader = g.createShader(src===vertex ? g.VERTEX_SHADER : g.FRAGMENT_SHADER)!;
      g.shaderSource(shader,src);
      g.compileShader(shader);
      g.attachShader(p,shader);
      g.deleteShader(shader);
      if (!g.getShaderParameter(shader,g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(shader) ?? "Shader error");
    }
    g.linkProgram(p);
    if(!g.getProgramParameter(p,g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p) ?? "Link error");
    const u: Record<string, WebGLUniformLocation|null> = {};
    for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++) {
      const name = g.getActiveUniform(p,i)!.name;
      u[name] = g.getUniformLocation(p,name);
    }
    return {p,u};
  }

  try {
    const flow = program(gl,paint), text = program(gl,render);
    const texture = () => {
      const tex = gl.createTexture()!;
      dispose.push(()=>gl.deleteTexture(tex));
      gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
      for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
      return tex;
    };
    const buffer = () => {
      const tex = texture(), fbo = gl.createFramebuffer();
      dispose.push(()=>gl.deleteFramebuffer(fbo));
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      return {tex,fbo};
    };
    let front = buffer(), back = buffer();
    gl.activeTexture(gl.TEXTURE1);
    const atlas = texture();
    gl.useProgram(text.p);
    gl.uniform1i(text.u.atlas,1);
    gl.uniform1f(text.u.count,chars.length);
    colors.forEach((hex,i)=>{
      const n = parseInt(hex.slice(1),16);
      gl.uniform3f(text.u[["dim","red","bright"][i]],(n>>16)/255,((n>>8)&255)/255,(n&255)/255);
    });
    let w=1,h=1;
    function clear() {
      if(!gl) return;
      gl.clearColor(128/255,128/255,0,0);
      for(const target of [front,back]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,target.fbo);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    return {
      destroy, clear,
      resize(width:number,height:number,cell:number,font:string,scale:number) {
        canvas.width = Math.round(width*scale);
        canvas.height = Math.round(height*scale);
        w=Math.max(1,Math.ceil(width/3));
        h=Math.max(1,Math.ceil(height/3));
        gl.activeTexture(gl.TEXTURE0);
        for(const target of [front,back]){
          gl.bindTexture(gl.TEXTURE_2D,target.tex);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        }
        clear();
        const strip = document.createElement("canvas");
        const side = Math.ceil(cell*3);
        strip.width=side*chars.length;
        strip.height=side;
        const ctx = strip.getContext("2d")!;
        ctx.scale(side/cell,side/cell);
        ctx.font=font;
        ctx.textAlign="center";
        ctx.textBaseline="middle";
        [...chars].forEach((char,i)=>ctx.fillText(char,(i+.5)*cell,cell*.5));
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D,atlas);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,strip);
        gl.activeTexture(gl.TEXTURE0);
        for(const {p,u} of [flow,text]){
          gl.useProgram(p);
          gl.uniform2f(u.size,width,height);
          gl.uniform1f(u.cell,cell);
        }
      },
      draw(now:number,dt:number,x:number,y:number,px:number,py:number,radius:number,speed:number,active:boolean) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,back.fbo);
        gl.viewport(0,0,w,h);
        gl.useProgram(flow.p);
        gl.bindTexture(gl.TEXTURE_2D,front.tex);
        gl.uniform2f(flow.u.start,px,py);
        gl.uniform2f(flow.u.tip,x,y);
        gl.uniform1f(flow.u.time,now/1000);
        gl.uniform1f(flow.u.dt,dt/1000);
        gl.uniform1f(flow.u.radius,radius);
        gl.uniform1f(flow.u.speed,speed);
        gl.uniform1f(flow.u.down,active?1:0);
        gl.drawArrays(gl.TRIANGLES,0,3);
        [front,back]=[back,front];
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(text.p);
        gl.bindTexture(gl.TEXTURE_2D,front.tex);
        gl.uniform2f(text.u.tip,x,y);
        gl.uniform1f(text.u.time,now/1000);
        gl.drawArrays(gl.TRIANGLES,0,3);
      },
    };
  } catch(error) {
    destroy();
    console.warn("Using Canvas ASCII fallback",error);
    return null;
  }
}

