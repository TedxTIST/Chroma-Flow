// Configuration - matching original implementation
export const CONFIG = {
  THREAD_COUNT: 100,
  THREAD_LENGTH: 30,
  GRAVITY: 0.4,
  REST_LENGTH: 12,
  CONSTRAINT_ITERATIONS: 3,
  DAMPING: 0.92,
  INFLUENCE_RADIUS: 350,
  HEAD_PULL_NEAR: 0.22,
  HEAD_PULL_FAR: 0.1,
  CLUSTER_PULL_NEAR: 0.08,
  CLUSTER_PULL_FAR: -0.01,
  SPREAD_GAIN: 1.5,
  HEAD_REPEL_RADIUS_NEAR: 40,
  HEAD_REPEL_RADIUS_FAR: 210,
  HEAD_REPEL_FORCE_NEAR: 0.05,
  HEAD_REPEL_FORCE_FAR: 0.2,
  COLOR: [1.0, 0.0, 0.0], // RGB normalized (red)
};

// Calculate influence based on distance to cursor
export function influenceFor(px, py, mouseX, mouseY) {
  const dx = mouseX - px;
  const dy = mouseY - py;
  const dist = Math.hypot(dx, dy);
  return Math.max(0, 1 - dist / CONFIG.INFLUENCE_RADIUS);
}

// Thread class with Verlet physics
export class Thread {
  constructor(index, width, height) {
    this.index = index;
    this.nodes = [];
    
    // Random offset for bundle volume
    this.offset = {
      x: (Math.random() - 0.5) * 8,
      y: (Math.random() - 0.5) * 8
    };
    
    // Initialize nodes at center
    for (let i = 0; i < CONFIG.THREAD_LENGTH; i++) {
      const x = width / 2;
      const y = height / 2;
      this.nodes.push({ x, y, px: x, py: y });
    }
  }
  
  update(mouseX, mouseY) {
    const head = this.nodes[0];
    
    // Verlet integration for head
    const vxHead = (head.x - head.px) * CONFIG.DAMPING;
    const vyHead = (head.y - head.py) * CONFIG.DAMPING;
    
    const influence = influenceFor(head.x, head.y, mouseX, mouseY);
    const headPull = CONFIG.HEAD_PULL_FAR + (CONFIG.HEAD_PULL_NEAR - CONFIG.HEAD_PULL_FAR) * influence;
    const clusterPull = CONFIG.CLUSTER_PULL_FAR + (CONFIG.CLUSTER_PULL_NEAR - CONFIG.CLUSTER_PULL_FAR) * influence;
    const effectiveRest = CONFIG.REST_LENGTH * (1 + CONFIG.SPREAD_GAIN * (1 - influence));
    
    head.px = head.x;
    head.py = head.y;
    
    // Head follows cursor with offset
    head.x += vxHead + (mouseX + this.offset.x - head.x) * headPull;
    head.y += vyHead + (mouseY + this.offset.y - head.y) * headPull + CONFIG.GRAVITY * 0.2;
    
    // Extra clustering force
    head.x += (mouseX - head.x) * clusterPull;
    head.y += (mouseY - head.y) * clusterPull;
    
    // Integrate tail nodes with gravity
    for (let i = 1; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const vx = (node.x - node.px) * CONFIG.DAMPING;
      const vy = (node.y - node.py) * CONFIG.DAMPING + CONFIG.GRAVITY * 0.6;
      
      node.px = node.x;
      node.py = node.y;
      node.x += vx;
      node.y += vy;
    }
    
    // Distance constraints
    for (let iter = 0; iter < CONFIG.CONSTRAINT_ITERATIONS; iter++) {
      for (let i = 1; i < this.nodes.length; i++) {
        const a = this.nodes[i - 1];
        const b = this.nodes[i];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const diff = (dist - effectiveRest) / dist;
        const adjust = diff * 0.5;
        dx *= adjust;
        dy *= adjust;
        a.x += dx;
        a.y += dy;
        b.x -= dx;
        b.y -= dy;
      }
    }
    
    // Gentle attraction toward cursor
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const pull = 0.02 * influence * (1 - i / this.nodes.length);
      node.x += (mouseX - node.x) * pull;
      node.y += (mouseY - node.y) * pull;
    }
  }
}

// Apply head repulsion between all threads
export function applyHeadRepulsion(threads, mouseX, mouseY) {
  for (let i = 0; i < threads.length; i++) {
    const a = threads[i].nodes[0];
    for (let j = i + 1; j < threads.length; j++) {
      const b = threads[j].nodes[0];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      
      const influenceA = influenceFor(a.x, a.y, mouseX, mouseY);
      const influenceB = influenceFor(b.x, b.y, mouseX, mouseY);
      const influenceAvg = (influenceA + influenceB) * 0.5;
      
      const radius = CONFIG.HEAD_REPEL_RADIUS_NEAR + 
        (CONFIG.HEAD_REPEL_RADIUS_FAR - CONFIG.HEAD_REPEL_RADIUS_NEAR) * (1 - influenceAvg);
      const force = CONFIG.HEAD_REPEL_FORCE_NEAR + 
        (CONFIG.HEAD_REPEL_FORCE_FAR - CONFIG.HEAD_REPEL_FORCE_NEAR) * (1 - influenceAvg);
      const radiusSq = radius * radius;
      
      if (distSq > 0 && distSq < radiusSq) {
        const dist = Math.sqrt(distSq) || 1;
        const strength = (1 - dist / radius) * force;
        const fx = (dx / dist) * strength;
        const fy = (dy / dist) * strength;
        
        a.x -= fx;
        a.y -= fy;
        b.x += fx;
        b.y += fy;
        a.px = a.x;
        a.py = a.y;
        b.px = b.x;
        b.py = b.y;
      }
    }
  }
}
