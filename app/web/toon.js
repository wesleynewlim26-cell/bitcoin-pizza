// 2D drawing helpers for the flat character cards (Canvas 2D).
// All drawing is procedural, deterministic, no external assets.

export class Pen {
  constructor(g) { this.g = g; this.rot = null; this.clipPath = null; }
  save() { this.g.save(); }
  restore() { this.g.restore(); }
  translate(x, y) { this.g.translate(x, y); }
  rotate(a) { this.g.rotate(a); }
  scale(x, y) { this.g.scale(x, y); }

  // ----- primitive shapes -----
  dot(x, y, r, color) { this.g.fillStyle = color; this.g.beginPath(); this.g.arc(x, y, r, 0, 7); this.g.fill(); }
  ell(x, y, rx, ry, color, lw) { this.g.beginPath(); this.g.ellipse(x, y, rx, ry, 0, 0, 7); if (color) { this.g.fillStyle = color; this.g.fill(); } if (lw) { this.g.lineWidth = lw; this.g.strokeStyle = color; this.g.stroke(); } }
  rect(x, y, w, h, color, lw) { if (color) { this.g.fillStyle = color; this.g.fillRect(x, y, w, h); } if (lw) { this.g.lineWidth = lw; this.g.strokeStyle = color; this.g.strokeRect(x, y, w, h); } }
  roundRect(x, y, w, h, r, color, lw) { this.g.beginPath(); this.g.roundRect(x, y, w, h, r); if (color) { this.g.fillStyle = color; this.g.fill(); } if (lw) { this.g.lineWidth = lw; this.g.strokeStyle = color; this.g.stroke(); } }

  // ----- strokes -----
  stroke(pts, w, color) { if (!pts.length) return; this.g.strokeStyle = color; this.g.lineWidth = w; this.g.lineCap = 'round'; this.g.lineJoin = 'round'; this.g.beginPath(); this.g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) this.g.lineTo(pts[i][0], pts[i][1]); this.g.stroke(); }

  // ----- fills with ink ring -----
  shadedFill(pts, base, shade, lightDir, radius) {
    this.g.fillStyle = base; this.g.beginPath(); this.g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) this.g.lineTo(pts[i][0], pts[i][1]); this.g.closePath(); this.g.fill();
    // simple directional shade
    this.g.save(); this.g.clip();
    const grad = this.g.createLinearGradient(0, 0, Math.cos(lightDir) * radius * 2, Math.sin(lightDir) * radius * 2);
    grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, shade);
    this.g.fillStyle = grad; this.g.fillRect(-1000, -1000, 2000, 2000);
    this.g.restore();
  }

  gradFill(pts, base, shade, lightDir) {
    this.g.fillStyle = base; this.g.beginPath(); this.g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) this.g.lineTo(pts[i][0], pts[i][1]); this.g.closePath(); this.g.fill();
    this.g.save(); this.g.clip();
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const grad = this.g.createLinearGradient(cx - 100, cy - 100, cx + 100, cy + 100);
    grad.addColorStop(0, 'rgba(255,255,255,0.15)'); grad.addColorStop(1, shade);
    this.g.fillStyle = grad; this.g.fillRect(-1000, -1000, 2000, 2000);
    this.g.restore();
  }

  clip(pts, fn) { this.g.save(); this.g.beginPath(); this.g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) this.g.lineTo(pts[i][0], pts[i][1]); this.g.closePath(); this.g.clip(); fn(); this.g.restore(); }

  inkRing(pts, w, thick) {
    this.g.strokeStyle = '#282236'; this.g.lineWidth = w * thick; this.g.lineCap = 'round'; this.g.lineJoin = 'round';
    this.g.beginPath(); this.g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) this.g.lineTo(pts[i][0], pts[i][1]); this.g.closePath(); this.g.stroke();
  }

  band(pts, color, w, scale) { // pts: [[x1,y1],[x2,y2]] - draw a band across shape
    this.g.strokeStyle = color; this.g.lineWidth = w * scale; this.g.lineCap = 'butt';
    this.g.beginPath(); this.g.moveTo(pts[0][0], pts[0][1]); this.g.lineTo(pts[1][0], pts[1][1]); this.g.stroke(); }
}