// Bộ Xúc xắc 3D CSS chân thực (hỗ trợ 2 hoặc 3 viên xúc xắc)

// Góc xoay mục tiêu (rotateX, rotateY) để đưa từng mặt (1..6) hướng thẳng về người chơi
const FACE_ROTATIONS = {
  1: { x: 0,    y: 0 },
  2: { x: -90,  y: 0 },
  3: { x: 0,    y: -90 },
  4: { x: 0,    y: 90 },
  5: { x: 90,   y: 0 },
  6: { x: 180,  y: 0 },
};

// Tọa độ các chấm tròn trên mỗi mặt (lưới 3x3: 1..9)
const PIP_LAYOUT = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

function buildFaceHTML(faceNum) {
  const pips = PIP_LAYOUT[faceNum];
  let cells = '';
  for (let i = 1; i <= 9; i++) {
    const hasPip = pips.includes(i);
    const pipClass = faceNum === 1 ? 'pip pip-red' : (faceNum === 6 ? 'pip pip-gold' : 'pip');
    cells += `<span class="pip-cell">${hasPip ? `<span class="${pipClass}"></span>` : ''}</span>`;
  }
  return `<div class="die-face face-${faceNum}">${cells}</div>`;
}

export class Dice3DController {
  constructor(container) {
    this.container = container;
    this.count = 2;
    this.spinCounts = [0, 0, 0];
    this.setCount(2);
  }

  setCount(count) {
    this.count = count;
    this.spinCounts = Array(count).fill(0);
    this.container.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const scene = document.createElement('div');
      scene.className = 'die-scene';
      scene.innerHTML = `
        <div class="die-cube" data-index="${i}">
          ${buildFaceHTML(1)}
          ${buildFaceHTML(2)}
          ${buildFaceHTML(3)}
          ${buildFaceHTML(4)}
          ${buildFaceHTML(5)}
          ${buildFaceHTML(6)}
        </div>
        <div class="die-shadow"></div>
      `;
      this.container.appendChild(scene);
    }
  }

  async rollTo(values, isSpecial = false) {
    const cubes = this.container.querySelectorAll('.die-cube');
    const scenes = this.container.querySelectorAll('.die-scene');

    scenes.forEach((sc) => {
      sc.classList.remove('special-glow');
      sc.classList.add('rolling-bounce');
    });

    values.forEach((val, idx) => {
      const cube = cubes[idx];
      if (!cube) return;
      this.spinCounts[idx] = (this.spinCounts[idx] || 0) + 1;
      const base = FACE_ROTATIONS[val] || FACE_ROTATIONS[1];
      const extraX = (2 + Math.floor(Math.random() * 2)) * 360 * this.spinCounts[idx];
      const extraY = (2 + Math.floor(Math.random() * 2)) * 360 * this.spinCounts[idx];
      cube.style.transform = `rotateX(${base.x + extraX}deg) rotateY(${base.y + extraY}deg)`;
    });

    await new Promise((r) => setTimeout(r, 820));

    scenes.forEach((sc) => {
      sc.classList.remove('rolling-bounce');
      if (isSpecial) sc.classList.add('special-glow');
    });
  }
}
