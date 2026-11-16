
class MathBackground extends HTMLElement {

    connectedCallback() {
        if (this.initialized) return;
        this.initialized = true;

        const shadow = this.attachShadow({ mode: "open" });

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        const style = document.createElement("style");

        style.textContent = `
            :host {
                position: fixed;
                inset: 0;
                display: block;
                width: 100vw;
                height: 100vh;
                z-index: 0;
                pointer-events: none;
            }

            canvas {
                width: 100%;
                height: 100%;
                display: block;
            }
        `;

        shadow.append(style, canvas);

        // Low-resolution canvas for faster Voronoi calculations
        const buffer = document.createElement("canvas");
        const bctx = buffer.getContext("2d");

        let width = 0;
        let height = 0;

        let particles = [];
        let animationId;
        let frame = 0;

        const scale = 0.2;
        const particleCount = 45;

        const mouse = {
            x: -1000,
            y: -1000
        };

        // Generate a random blue color
        function randomBlue() {
            const hue = 195 + Math.random() * 35;
            const saturation = 65 + Math.random() * 25;
            const lightness = 35 + Math.random() * 35;

            return {
                h: hue,
                s: saturation,
                l: lightness
            };
        }

        // Convert HSL to RGB
        function hslToRgb(h, s, l) {
            s /= 100;
            l /= 100;

            const k = n => (n + h / 30) % 12;

            const a = s * Math.min(l, 1 - l);

            const f = n =>
                l - a * Math.max(
                    -1,
                    Math.min(k(n) - 3, 9 - k(n), 1)
                );

            return [
                Math.round(f(0) * 255),
                Math.round(f(8) * 255),
                Math.round(f(4) * 255)
            ];
        }

        // Initialize particles
        function createParticles() {
            particles = [];

            for (let i = 0; i < particleCount; i++) {
                particles.push({
                    x: Math.random() * width,
                    y: Math.random() * height,

                    vx: (Math.random() - 0.5) * 0.8,
                    vy: (Math.random() - 0.5) * 0.8,

                    color: hslToRgb(
                        ...Object.values(randomBlue())
                    )
                });
            }
        }

        // Resize everything
        function resize() {
            const dpr = Math.min(
                window.devicePixelRatio || 1,
                2
            );

            width = window.innerWidth;
            height = window.innerHeight;

            canvas.width = width * dpr;
            canvas.height = height * dpr;

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            buffer.width = Math.max(1, Math.floor(width * scale));
            buffer.height = Math.max(1, Math.floor(height * scale));

            createParticles();
        }

        // Calculate Voronoi cells
        function drawVoronoi() {

            const w = buffer.width;
            const h = buffer.height;

            const image = bctx.createImageData(w, h);
            const pixels = image.data;

            // Scale particle positions to buffer coordinates
            const sites = particles.map(p => ({
                x: p.x * scale,
                y: p.y * scale,
                color: p.color
            }));

            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {

                    let closest = Infinity;
                    let second = Infinity;
                    let closestSite = null;

                    // Find the two nearest particles
                    for (const site of sites) {

                        const dx = x - site.x;
                        const dy = y - site.y;

                        const distance = dx * dx + dy * dy;

                        if (distance < closest) {
                            second = closest;
                            closest = distance;
                            closestSite = site;
                        } else if (distance < second) {
                            second = distance;
                        }
                    }

                    const index = (y * w + x) * 4;

                    const color = closestSite.color;

                    pixels[index] = color[0];
                    pixels[index + 1] = color[1];
                    pixels[index + 2] = color[2];
                    pixels[index + 3] = 255;
                }
            }

            bctx.putImageData(image, 0, 0);
        }

        // Move particles
        function updateParticles() {

            for (const p of particles) {

                p.x += p.vx;
                p.y += p.vy;

                // Screen boundaries
                if (p.x < 0 || p.x > width) p.vx *= -1;
                if (p.y < 0 || p.y > height) p.vy *= -1;

                // Mouse interaction
                const dx = p.x - mouse.x;
                const dy = p.y - mouse.y;

                const distance = Math.hypot(dx, dy);

                if (distance < 180 && distance > 0) {

                    const force =
                        (1 - distance / 180) * 0.8;

                    p.vx += dx / distance * force * 0.05;
                    p.vy += dy / distance * force * 0.05;
                }

                // Keep movement controlled
                p.vx *= 0.995;
                p.vy *= 0.995;

                const speed = Math.hypot(p.vx, p.vy);

                if (speed > 1.2) {
                    p.vx *= 1.2 / speed;
                    p.vy *= 1.2 / speed;
                }
            }
        }

        // Draw particle centers
        function drawSites() {

            for (const p of particles) {

                ctx.beginPath();
                ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);

                ctx.fillStyle = "#ffffff";

                ctx.fill();
            }

            ctx.shadowBlur = 0;
        }

        // Main animation
        function animate() {

            updateParticles();

            // Recalculate Voronoi every 3 frames
            if (frame % 3 === 0) {
                drawVoronoi();
            }

            ctx.clearRect(0, 0, width, height);

            ctx.imageSmoothingEnabled = true;

            ctx.drawImage(
                buffer,
                0, 0,
                width, height
            );

            frame++;

            animationId = requestAnimationFrame(animate);
        }

        // Mouse tracking
        function onMouseMove(e) {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        }

        function onMouseLeave() {
            mouse.x = -1000;
            mouse.y = -1000;
        }

        window.addEventListener("resize", resize);
        window.addEventListener("pointermove", onMouseMove);
        window.addEventListener("blur", onMouseLeave);

        resize();
        drawVoronoi();
        animate();

        this.cleanup = () => {
            cancelAnimationFrame(animationId);

            window.removeEventListener("resize", resize);
            window.removeEventListener("pointermove", onMouseMove);
            window.removeEventListener("blur", onMouseLeave);
        };
    }

    disconnectedCallback() {
        this.cleanup?.();
        this.initialized = false;
    }
}

if (!customElements.get("math-background")) {
    customElements.define("math-background", MathBackground);
}
