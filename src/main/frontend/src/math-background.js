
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

        let width = 0;
        let height = 0;

        const buffer = document.createElement("canvas");
        const bctx = buffer.getContext("2d");
        const scale = 1;

        let particles = [];
        let animationId;
        let frame = 0;

        const particleCount = 90;

        const mouse = {
            x: -1000,
            y: -1000
        };

        let scrollVelocity = 0;
        let targetScrollVelocity = 0;
        let lastScrollY = window.scrollY;

        // Generate a random blue color
        function randomBlue() {
            const hue = 250 + Math.random() * 25;
            const saturation = 30 + Math.random() * 10;
            const lightness = 10 + Math.random() * 10;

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
                    y: (Math.random() * height * 3) - height,

                    vx: (Math.random() - 0.5) * 1.5,
                    vy: (Math.random() - 0.5) * 1.5,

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

        function drawVoronoi(x,y,w,h) {
            const cx = x+w/2;
            const cy = y+h/2;
            const diameter = Math.sqrt(w * w + h * h);

            let closest = [0,Infinity]
            let secondClosest = [0,Infinity]

            for (let i = 0; i < particles.length; i++) {
                let p = particles[i];
                let sqrDst = (p.x * scale - cx)**2 + (p.y * scale - cy)**2
                if (sqrDst < secondClosest[1]) {
                    if (sqrDst < closest[1]) {
                        secondClosest = closest
                        closest = [i, sqrDst]
                    } else {
                        secondClosest = [i, sqrDst]
                    }
                }
            }

            closest[1] = Math.sqrt(closest[1]);
            secondClosest[1] = Math.sqrt(secondClosest[1]);

            if (secondClosest[1] - closest[1] > diameter || (w < 1 && h < 1)) {
                bctx.fillStyle = `rgb(${particles[closest[0]].color.join(",")})`;
                bctx.fillRect(x,y,w,h);
            } else {
                drawVoronoi(x,y,w/2,h/2)
                drawVoronoi(x + w/2,y,w/2,h/2)
                drawVoronoi(x + w/2,y + h/2,w/2,h/2)
                drawVoronoi(x,y + h/2,w/2,h/2)
            }
        }

        // Move particles
        function updateParticles() {

            scrollVelocity += (targetScrollVelocity - scrollVelocity) * 0.15;
            targetScrollVelocity *= 0.85;

            for (const p of particles) {

                p.x += p.vx;
                p.y += p.vy;

                p.y -= scrollVelocity * 0.15;

                // Screen boundaries
                if (p.x < 0 || p.x > width) p.vx *= -1;
                if (p.y < -height) p.y = height * 2;
                if (p.y > height *2) p.y = -height;


            }
        }

        // Main animation
        function animate() {

            updateParticles();

            drawVoronoi(0,0,buffer.width,buffer.height);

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

        function onScroll() {
            const currentScrollY = window.scrollY;

            targetScrollVelocity = currentScrollY - lastScrollY;

            lastScrollY = currentScrollY;
        }

        window.addEventListener("resize", resize);
        window.addEventListener("pointermove", onMouseMove);
        window.addEventListener("blur", onMouseLeave);
        window.addEventListener("scroll", onScroll);

        resize();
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
