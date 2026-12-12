
import React, { Component } from "react";

class FogComponent extends Component {
  constructor(props) {
    super(props);
    this.containerRef = React.createRef();
    this.canvasRef = React.createRef();
    this.frameId = null;
    this.lastFrame = 0;
    this.phase = 0;
  }

  componentDidMount() {
    this.canvas = this.canvasRef.current;
    this.ctx = this.canvas.getContext("2d", { alpha: false });

    if (!this.ctx) return;

    this.cloudCanvas = document.createElement("canvas");
    this.cloudCtx = this.cloudCanvas.getContext("2d");
    this.resize();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.containerRef.current);

    this.animate = this.animate.bind(this);

    document.addEventListener("visibilitychange", this.handleVisibility);

    this.lastFrame = -Infinity;
    this.animate(performance.now());
  }

  componentWillUnmount() {
    cancelAnimationFrame(this.frameId);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }

    document.removeEventListener(
      "visibilitychange",
      this.handleVisibility
    );
  }

  handleVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    } else if (this.frameId === null) {
      this.lastFrame = 0;
      this.frameId = requestAnimationFrame(this.animate);
    }
  };

  resize() {
    const container = this.containerRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const canvasWidth = Math.round(width * dpr);
    const canvasHeight = Math.round(height * dpr);

    if (this.canvas.width !== canvasWidth) {
      this.canvas.width = canvasWidth;
    }

    if (this.canvas.height !== canvasHeight) {
      this.canvas.height = canvasHeight;
    }

    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";

    // Низкое разрешение облачного слоя экономит CPU.
    const cloudWidth = Math.max(
      120,
      Math.min(320, Math.round(width / 4))
    );

    const cloudHeight = Math.max(
      70,
      Math.round(cloudWidth * height / width)
    );

    if (this.cloudCanvas.width !== cloudWidth) {
      this.cloudCanvas.width = cloudWidth;
    }

    if (this.cloudCanvas.height !== cloudHeight) {
      this.cloudCanvas.height = cloudHeight;
    }

    this.imageData = this.cloudCtx.createImageData(
      this.cloudCanvas.width,
      this.cloudCanvas.height
    );

    this.pixels = this.imageData.data;
  }

  hash(x, y) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);

    const fx = x - ix;
    const fy = y - iy;

    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const a = this.hash(ix, iy);
    const b = this.hash(ix + 1, iy);
    const c = this.hash(ix, iy + 1);
    const d = this.hash(ix + 1, iy + 1);

    const top = a + (b - a) * sx;
    const bottom = c + (d - c) * sx;

    return top + (bottom - top) * sy;
  }


  cloudNoise(x, y, time) {
    // Искажаем координаты, чтобы облака не выглядели
    // как простые регулярные шумовые пятна.
    const warpX = this.noise(
      x * 0.55 + time * 0.08 + time * 0.015,
      y * 0.55
    );

    const warpY = this.noise(
      x * 0.55,
      y * 0.55 + time * 0.06 + Math.sin(time * 0.15) * 0.08
    );

    x += (warpX - 0.5) * 1.4;
    y += (warpY - 0.5) * 1.1;

    let value = 0;
    let amplitude = 0.5;
    let frequency = 1;

    for (let i = 0; i < 4; i++) {
      value += amplitude * this.noise(
        x * frequency + time * (0.12 + i * 0.04),
                                      y * frequency + time * 0.025
      );

      amplitude *= 0.5;
      frequency *= 2;
    }

    return value;
  }



  renderClouds(time) {
    const width = this.cloudCanvas.width;
    const height = this.cloudCanvas.height;

    let index = 0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = x / width * 4.5;
        const ny = y / height * 2.8;

        const n = this.cloudNoise(nx, ny, time);

        // Более выраженные границы облачных масс.
        let density = (n - 0.46) / 0.19;
        density = Math.max(0, Math.min(1, density));

        // Сглаживание границы, но без чрезмерной дымки.
        density = density * density * (3 - 2 * density);

        // Направленное освещение: источник света сверху слева.
        const verticalLight = 1 - y / height;
        const horizontalLight = 1 - x / width;

        const light = Math.max(
          0,
          Math.min(
            1,
            verticalLight * 0.55 +
            horizontalLight * 0.25 +
            density * 0.35
          )
        );

        // Мелкая неоднородность фактуры внутри облаков.
        const detail = this.noise(
          nx * 16 + time * 0.02,
          ny * 16 + time * 0.01
        );

        const texture = detail - 0.5;

        // Фактура влияет на плотность и освещение,
        // но не создаёт облака там, где их раньше не было.
        const alpha = Math.round(
          density * (220 + texture * 35)
        );

        const texturedLight = Math.max(
          0,
          Math.min(1, light + texture * 0.12)
        );

        const verticalTint = y / height;

        this.pixels[index++] = 185 + texturedLight * 70;
        this.pixels[index++] = 180 + texturedLight * 65 - verticalTint * 8;
        this.pixels[index++] = 195 + texturedLight * 60 - verticalTint * 18;
        this.pixels[index++] = alpha;
      }
    }

    this.cloudCtx.putImageData(this.imageData, 0, 0);
  }


  animate(timestamp) {
    if (timestamp - this.lastFrame < 50) {
      this.frameId = requestAnimationFrame(this.animate);
      return;
    }

    this.lastFrame = timestamp;
    this.phase += 0.05;

    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;

    // Цвет неба.
    const gradient = ctx.createLinearGradient(0, 0, width, height);

    gradient.addColorStop(0, "#537dcd");
    gradient.addColorStop(0.35, "#a9a5d4");
    gradient.addColorStop(0.7, "#e9b3b0");
    gradient.addColorStop(1, "#b6a574");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    this.renderClouds(this.phase);

    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.filter = "blur(2.5px)";
    ctx.drawImage(this.cloudCanvas, 0, 0, width, height);
    ctx.restore();

    this.frameId = requestAnimationFrame(this.animate);
  }

  render() {
    return (
      <div
      ref={this.containerRef}
      style={{
        minHeight: "100vh",
        width: "100%",
        position: "relative",
        overflow: "hidden"
      }}
      >
      <canvas
      ref={this.canvasRef}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 0
      }}
      />

      <div style={{ position: "relative", zIndex: 1 }}>
      {this.props.children}
      </div>
      </div>
    );
  }
}

export default FogComponent;
