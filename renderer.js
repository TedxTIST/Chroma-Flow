import {
  lineVertexShader,
  lineFragmentShader,
  quadVertexShader,
  blurHorizontalShader,
  blurVerticalShader,
  compositeShader
} from './shaders.js';
import { CONFIG } from './physics.js';

// Compile a shader from source
function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

// Create a shader program from vertex and fragment shaders
function createProgram(gl, vertexSource, fragmentSource) {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  
  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}

// Create a framebuffer with texture attachment
function createFramebuffer(gl, width, height) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  
  return { framebuffer, texture };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { 
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false
    });
    
    if (!this.gl) {
      throw new Error('WebGL not supported');
    }
    
    this.width = 0;
    this.height = 0;
    this.dpr = window.devicePixelRatio || 1;
    
    this.initShaders();
    this.initBuffers();
    this.resize();
  }
  
  initShaders() {
    const gl = this.gl;
    
    // Line rendering program
    this.lineProgram = createProgram(gl, lineVertexShader, lineFragmentShader);
    this.lineLocations = {
      position: gl.getAttribLocation(this.lineProgram, 'a_position'),
      alpha: gl.getAttribLocation(this.lineProgram, 'a_alpha'),
      resolution: gl.getUniformLocation(this.lineProgram, 'u_resolution'),
      color: gl.getUniformLocation(this.lineProgram, 'u_color'),
    };
    
    // Horizontal blur program
    this.blurHProgram = createProgram(gl, quadVertexShader, blurHorizontalShader);
    this.blurHLocations = {
      position: gl.getAttribLocation(this.blurHProgram, 'a_position'),
      texCoord: gl.getAttribLocation(this.blurHProgram, 'a_texCoord'),
      texture: gl.getUniformLocation(this.blurHProgram, 'u_texture'),
      resolution: gl.getUniformLocation(this.blurHProgram, 'u_resolution'),
    };
    
    // Vertical blur program
    this.blurVProgram = createProgram(gl, quadVertexShader, blurVerticalShader);
    this.blurVLocations = {
      position: gl.getAttribLocation(this.blurVProgram, 'a_position'),
      texCoord: gl.getAttribLocation(this.blurVProgram, 'a_texCoord'),
      texture: gl.getUniformLocation(this.blurVProgram, 'u_texture'),
      resolution: gl.getUniformLocation(this.blurVProgram, 'u_resolution'),
    };
    
    // Composite program
    this.compositeProgram = createProgram(gl, quadVertexShader, compositeShader);
    this.compositeLocations = {
      position: gl.getAttribLocation(this.compositeProgram, 'a_position'),
      texCoord: gl.getAttribLocation(this.compositeProgram, 'a_texCoord'),
      original: gl.getUniformLocation(this.compositeProgram, 'u_original'),
      blurred: gl.getUniformLocation(this.compositeProgram, 'u_blurred'),
      bloomStrength: gl.getUniformLocation(this.compositeProgram, 'u_bloomStrength'),
    };
  }
  
  initBuffers() {
    const gl = this.gl;
    
    // Line buffer (will be updated each frame)
    this.linePositionBuffer = gl.createBuffer();
    this.lineAlphaBuffer = gl.createBuffer();
    
    // Fullscreen quad for post-processing
    this.quadPositionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadPositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1,  1, -1,  -1, 1,
      -1,  1,  1, -1,   1, 1
    ]), gl.STATIC_DRAW);
    
    this.quadTexCoordBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadTexCoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      0, 0,  1, 0,  0, 1,
      0, 1,  1, 0,  1, 1
    ]), gl.STATIC_DRAW);
  }
  
  resize() {
    const gl = this.gl;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    
    // Recreate framebuffers at new size
    const fbWidth = this.canvas.width;
    const fbHeight = this.canvas.height;
    
    this.sceneFB = createFramebuffer(gl, fbWidth, fbHeight);
    this.blurFB1 = createFramebuffer(gl, fbWidth, fbHeight);
    this.blurFB2 = createFramebuffer(gl, fbWidth, fbHeight);
  }
  
  // Generate smooth curve points using quadratic interpolation
  generateCurvePoints(nodes) {
    const points = [];
    
    if (nodes.length < 2) return points;
    
    // Start point
    points.push({ x: nodes[0].x, y: nodes[0].y });
    
    // Interpolate through nodes with smooth curves
    for (let i = 1; i < nodes.length - 1; i++) {
      const curr = nodes[i];
      const next = nodes[i + 1];
      
      // Midpoint as control target
      const mx = (curr.x + next.x) / 2;
      const my = (curr.y + next.y) / 2;
      
      // Add intermediate points for smooth curve
      const steps = 3;
      for (let t = 0; t <= steps; t++) {
        const p = t / steps;
        const ox = points[points.length - 1].x;
        const oy = points[points.length - 1].y;
        
        // Quadratic interpolation
        const t1 = 1 - p;
        const x = t1 * t1 * ox + 2 * t1 * p * curr.x + p * p * mx;
        const y = t1 * t1 * oy + 2 * t1 * p * curr.y + p * p * my;
        
        points.push({ x, y });
      }
    }
    
    return points;
  }
  
  render(threads) {
    const gl = this.gl;
    const dpr = this.dpr;
    
    // Build line geometry from all threads
    const positions = [];
    const alphas = [];
    
    for (const thread of threads) {
      const curvePoints = this.generateCurvePoints(thread.nodes);
      const opacity = 1 - (thread.index / CONFIG.THREAD_COUNT) * 0.8;
      
      // Create line segments
      for (let i = 0; i < curvePoints.length - 1; i++) {
        const p1 = curvePoints[i];
        const p2 = curvePoints[i + 1];
        
        // Scale positions by DPR
        positions.push(p1.x * dpr, p1.y * dpr);
        positions.push(p2.x * dpr, p2.y * dpr);
        
        // Fade alpha along the thread
        const fadeAlpha = opacity * (1 - i / curvePoints.length * 0.5);
        alphas.push(fadeAlpha, fadeAlpha);
      }
    }
    
    // === PASS 1: Render threads to framebuffer ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFB.framebuffer);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
    gl.useProgram(this.lineProgram);
    gl.uniform2f(this.lineLocations.resolution, this.canvas.width, this.canvas.height);
    gl.uniform3fv(this.lineLocations.color, CONFIG.COLOR);
    
    // Upload position data
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.lineLocations.position);
    gl.vertexAttribPointer(this.lineLocations.position, 2, gl.FLOAT, false, 0, 0);
    
    // Upload alpha data
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineAlphaBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(alphas), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.lineLocations.alpha);
    gl.vertexAttribPointer(this.lineLocations.alpha, 1, gl.FLOAT, false, 0, 0);
    
    // Enable blending for additive effect
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    
    gl.lineWidth(1.5);
    gl.drawArrays(gl.LINES, 0, positions.length / 2);
    
    // === PASS 2: Horizontal blur ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurFB1.framebuffer);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
    gl.useProgram(this.blurHProgram);
    gl.uniform2f(this.blurHLocations.resolution, this.canvas.width, this.canvas.height);
    
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneFB.texture);
    gl.uniform1i(this.blurHLocations.texture, 0);
    
    this.drawQuad(this.blurHLocations);
    
    // === PASS 3: Vertical blur ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurFB2.framebuffer);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
    gl.useProgram(this.blurVProgram);
    gl.uniform2f(this.blurVLocations.resolution, this.canvas.width, this.canvas.height);
    
    gl.bindTexture(gl.TEXTURE_2D, this.blurFB1.texture);
    gl.uniform1i(this.blurVLocations.texture, 0);
    
    this.drawQuad(this.blurVLocations);
    
    // === PASS 4: Composite to screen ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
    gl.useProgram(this.compositeProgram);
    
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneFB.texture);
    gl.uniform1i(this.compositeLocations.original, 0);
    
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blurFB2.texture);
    gl.uniform1i(this.compositeLocations.blurred, 1);
    
    gl.uniform1f(this.compositeLocations.bloomStrength, 1.5);
    
    gl.blendFunc(gl.ONE, gl.ONE);
    this.drawQuad(this.compositeLocations);
    
    gl.disable(gl.BLEND);
  }
  
  drawQuad(locations) {
    const gl = this.gl;
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadPositionBuffer);
    gl.enableVertexAttribArray(locations.position);
    gl.vertexAttribPointer(locations.position, 2, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadTexCoordBuffer);
    gl.enableVertexAttribArray(locations.texCoord);
    gl.vertexAttribPointer(locations.texCoord, 2, gl.FLOAT, false, 0, 0);
    
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
