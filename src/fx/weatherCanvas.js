// Hiệu ứng thời tiết Bốn Mùa (Xuân, Hạ, Thu, Đông) + Pháo hoa / Xu vàng trên Canvas 2D

export class WeatherFX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.season = 'spring';
    this.particles = [];
    this.bursts = [];
    this.rafId = null;
    this.time = 0;

    this.resize = this.resize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
    this.setSeason('spring');
    this.start();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setSeason(season) {
    this.season = season;
    this.particles = [];
    const count = season === 'winter' ? 95 : season === 'summer' ? 42 : 55;
    for (let i = 0; i < count; i++) {
      this.particles.push(this._spawnParticle(true));
    }
  }

  _spawnParticle(randomY = false) {
    const w = this.width || 1280;
    const h = this.height || 800;
    const s = this.season;

    if (s === 'spring') {
      const isMai = Math.random() < 0.35;
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -20,
        size: 5 + Math.random() * 7,
        vx: -0.4 + Math.random() * 1.1,
        vy: 0.65 + Math.random() * 1.1,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.04,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.015 + Math.random() * 0.02,
        color: isMai ? '#FDE047' : (Math.random() < 0.5 ? '#F9A8D4' : '#F472B6'),
        alpha: 0.55 + Math.random() * 0.4,
      };
    }

    if (s === 'summer') {
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + 20,
        size: 6 + Math.random() * 22,
        vx: -0.25 + Math.random() * 0.5,
        vy: -(0.2 + Math.random() * 0.5),
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.01 + Math.random() * 0.015,
        color: Math.random() < 0.55 ? 'rgba(254, 240, 138, 0.28)' : 'rgba(125, 211, 252, 0.25)',
        alpha: 0.35 + Math.random() * 0.45,
      };
    }

    if (s === 'autumn') {
      const colors = ['#EA580C', '#F59E0B', '#D97706', '#DC2626', '#FBBF24'];
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -24,
        size: 7 + Math.random() * 9,
        vx: 0.4 + Math.random() * 1.2,
        vy: 0.8 + Math.random() * 1.3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.055,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.02 + Math.random() * 0.025,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.65 + Math.random() * 0.32,
      };
    }

    // winter
    const depth = 0.4 + Math.random() * 0.9;
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -15,
      size: (1.8 + Math.random() * 3.8) * depth,
      vx: (-0.3 + Math.random() * 0.6) * depth,
      vy: (0.6 + Math.random() * 1.4) * depth,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.012 + Math.random() * 0.018,
      alpha: 0.4 + Math.random() * 0.55,
      depth,
    };
  }

  // Bắn hiệu ứng ăn mừng (tiền, chiến thắng, tổ hợp đặc biệt, xây biệt thự)
  spawnBurst(x, y, type = 'gold', count = 28) {
    const palettes = {
      gold: ['#FACC15', '#FDE047', '#F59E0B', '#FEF08A', '#FFFFFF'],
      celebrate: ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#A855F7', '#EC4899'],
      special: ['#38BDF8', '#FACC15', '#E879F9', '#FFFFFF'],
    };
    const colors = palettes[type] || palettes.gold;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 2.5 + Math.random() * 6.5;
      this.bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.2,
        size: 4 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        life: 0,
        maxLife: 45 + Math.random() * 35,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.2,
        shape: type === 'gold' ? 'coin' : 'confetti',
      });
    }
  }

  start() {
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  loop() {
    this.time += 0.016;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Hiệu ứng ánh sáng nền đặc trưng từng mùa
    if (this.season === 'summer') {
      // Tia nắng rực rỡ từ góc trên bên phải
      const grad = ctx.createRadialGradient(w * 0.85, h * 0.08, 10, w * 0.85, h * 0.08, Math.max(w, h) * 0.65);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
      grad.addColorStop(0.45, 'rgba(253, 186, 116, 0.08)');
      grad.addColorStop(1, 'rgba(253, 186, 116, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (this.season === 'autumn') {
      // Sương chiều nhẹ trôi ở đáy màn hình
      const fogGrad = ctx.createLinearGradient(0, h * 0.68, 0, h);
      fogGrad.addColorStop(0, 'rgba(255, 237, 213, 0)');
      fogGrad.addColorStop(1, `rgba(255, 237, 213, ${0.09 + Math.sin(this.time * 0.6) * 0.03})`);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
    }

    // Cập nhật & vẽ hạt thời tiết
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.sway += p.swaySpeed;
      p.x += p.vx + Math.sin(p.sway) * 0.6;
      p.y += p.vy;
      if (p.rot !== undefined) p.rot += p.vrot;

      // Wrap lại khi ra khỏi màn hình
      if (this.season === 'summer') {
        if (p.y < -30) {
          this.particles[i] = this._spawnParticle(false);
          continue;
        }
      } else {
        if (p.y > h + 30 || p.x > w + 40 || p.x < -40) {
          this.particles[i] = this._spawnParticle(false);
          continue;
        }
      }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);

      if (this.season === 'spring') {
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        // Cánh hoa mềm
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.season === 'summer') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.season === 'autumn') {
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        // Hình chiếc lá nhọn 2 đầu
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * 0.75, 0, 0, p.size);
        ctx.quadraticCurveTo(-p.size * 0.75, 0, 0, -p.size);
        ctx.fill();
      } else {
        // Tuyết rơi mềm có hào quang nhẹ
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(1, 'rgba(224,242,254,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Cập nhật & vẽ burst (pháo hoa / xu vàng)
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life++;
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.16; // trọng lực
      b.vx *= 0.985;
      b.rot += b.vrot;
      b.alpha = Math.max(0, 1 - b.life / b.maxLife);

      if (b.life >= b.maxLife) {
        this.bursts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.fillStyle = b.color;
      if (b.shape === 'coin') {
        ctx.beginPath();
        ctx.arc(0, 0, b.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        ctx.fillRect(-b.size, -b.size * 0.5, b.size * 2, b.size);
      }
      ctx.restore();
    }

    this.rafId = requestAnimationFrame(this.loop);
  }
}
