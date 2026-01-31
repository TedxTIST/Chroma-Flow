// Vertex shader for rendering thread lines
export const lineVertexShader = `
  attribute vec2 a_position;
  attribute float a_alpha;
  
  uniform vec2 u_resolution;
  
  varying float v_alpha;
  
  void main() {
    // Convert pixel coordinates to clip space (-1 to 1)
    vec2 clipSpace = (a_position / u_resolution) * 2.0 - 1.0;
    clipSpace.y *= -1.0; // Flip Y for canvas coordinates
    
    gl_Position = vec4(clipSpace, 0.0, 1.0);
    v_alpha = a_alpha;
  }
`;

// Fragment shader for thread lines with red glow
export const lineFragmentShader = `
  precision mediump float;
  
  varying float v_alpha;
  uniform vec3 u_color;
  
  void main() {
    gl_FragColor = vec4(u_color, v_alpha);
  }
`;

// Vertex shader for fullscreen quad (post-processing)
export const quadVertexShader = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  
  varying vec2 v_texCoord;
  
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
  }
`;

// Fragment shader for horizontal Gaussian blur
export const blurHorizontalShader = `
  precision mediump float;
  
  varying vec2 v_texCoord;
  uniform sampler2D u_texture;
  uniform vec2 u_resolution;
  
  void main() {
    float blur = 8.0;
    vec4 sum = vec4(0.0);
    float total = 0.0;
    
    for (float x = -4.0; x <= 4.0; x += 1.0) {
      float weight = exp(-x * x / (2.0 * blur));
      vec2 offset = vec2(x / u_resolution.x, 0.0);
      sum += texture2D(u_texture, v_texCoord + offset) * weight;
      total += weight;
    }
    
    gl_FragColor = sum / total;
  }
`;

// Fragment shader for vertical Gaussian blur
export const blurVerticalShader = `
  precision mediump float;
  
  varying vec2 v_texCoord;
  uniform sampler2D u_texture;
  uniform vec2 u_resolution;
  
  void main() {
    float blur = 8.0;
    vec4 sum = vec4(0.0);
    float total = 0.0;
    
    for (float y = -4.0; y <= 4.0; y += 1.0) {
      float weight = exp(-y * y / (2.0 * blur));
      vec2 offset = vec2(0.0, y / u_resolution.y);
      sum += texture2D(u_texture, v_texCoord + offset) * weight;
      total += weight;
    }
    
    gl_FragColor = sum / total;
  }
`;

// Fragment shader for compositing (additive blend)
export const compositeShader = `
  precision mediump float;
  
  varying vec2 v_texCoord;
  uniform sampler2D u_original;
  uniform sampler2D u_blurred;
  uniform float u_bloomStrength;
  
  void main() {
    vec4 original = texture2D(u_original, v_texCoord);
    vec4 blurred = texture2D(u_blurred, v_texCoord);
    
    // Additive blend for glow effect
    gl_FragColor = original + blurred * u_bloomStrength;
  }
`;
