import { Thread, applyHeadRepulsion, CONFIG } from './physics.js';
import { Renderer } from './renderer.js';

// Main application
class App {
  constructor() {
    this.canvas = document.getElementById('canvas');
    this.renderer = new Renderer(this.canvas);
    
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    
    // Mouse state
    this.mouse = {
      x: this.width / 2,
      y: this.height / 2
    };
    
    // Create threads
    this.threads = [];
    for (let i = 0; i < CONFIG.THREAD_COUNT; i++) {
      this.threads.push(new Thread(i, this.width, this.height));
    }
    
    this.setupEventListeners();
    this.animate();
  }
  
  setupEventListeners() {
    // Track mouse movement
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    });
    
    // Handle touch for mobile
    window.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        this.mouse.x = e.touches[0].clientX;
        this.mouse.y = e.touches[0].clientY;
      }
    });
    
    // Handle resize
    window.addEventListener('resize', () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.renderer.resize();
    });
  }
  
  update() {
    // Update all thread physics
    for (const thread of this.threads) {
      thread.update(this.mouse.x, this.mouse.y);
    }
    
    // Apply head repulsion between threads
    applyHeadRepulsion(this.threads, this.mouse.x, this.mouse.y);
  }
  
  animate() {
    this.update();
    this.renderer.render(this.threads);
    requestAnimationFrame(() => this.animate());
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new App();
});
