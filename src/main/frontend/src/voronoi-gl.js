
class VoronoiGl extends HTMLElement {

    connectedCallback() {
        if (this.initialized) return;
        this.initialized = true;

        const shadow = this.shadowRoot ||
            this.attachShadow({ mode: "open" });

        const canvas = document.createElement("canvas");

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

        shadow.replaceChildren(style, canvas);

        const gl = canvas.getContext("webgl", {
            alpha: false,
            antialias: false,
            depth: false,
            stencil: false
        });

        if (!gl) {
            console.error("WebGL unavailable");
            return;
        }

        // ----------------------------------------
        // SHADERS
        // ----------------------------------------

        const vertexShaderSource = `
            attribute vec2 a_position;

            void main() {
                gl_Position = vec4(a_position, 0.0, 1.0);
            }
        `;

        const fragmentShaderSource = `
            precision highp float;

            uniform vec2 u_resolution;
            uniform sampler2D u_particleData;

            const int MAX_PARTICLES = 90;

            // Decode a 16-bit normalized value
            float decode16(float hi, float lo) {
                return (hi * 255.0 * 256.0 + lo * 255.0) / 65535.0;
            }

            void main() {

                // Pixel coordinates, origin at top-left
                vec2 pixel = vec2(
                    gl_FragCoord.x,
                    gl_FragCoord.y
                );

                float closestDistance = 1e20;
                float secondDistance = 1e20;

                vec3 closestColor = vec3(0.0);

                for (int i = 0; i < MAX_PARTICLES; i++) {

                    float index = float(i);

                    float xCoord = (index + 0.5) / 90.0;

                    // Read position
                    vec4 posData = texture2D(
                        u_particleData,
                        vec2(xCoord, 0.25)
                    );

                    // Decode position
                    vec2 particlePosition = vec2(
                        decode16(posData.r, posData.g),
                        decode16(posData.b, posData.a) * 3.0 - 1.0
                    ) * u_resolution;

                    // Read color
                    vec3 particleColor = texture2D(
                        u_particleData,
                        vec2(xCoord, 0.75)
                    ).rgb;

                    // Calculate distance
                    vec2 delta = pixel - particlePosition;
                    float dist = dot(delta, delta);

                    // Find nearest and second nearest
                    if (dist < secondDistance) {

                        if (dist < closestDistance) {

                            secondDistance = closestDistance;
                            closestDistance = dist;

                            closestColor = particleColor;

                        } else {

                            secondDistance = dist;
                        }
                    }
                }

                gl_FragColor = vec4(closestColor, 1.0);
            }
        `;

        // ----------------------------------------
        // SHADER COMPILATION
        // ----------------------------------------

        function createShader(type, source) {

            const shader = gl.createShader(type);

            gl.shaderSource(shader, source);
            gl.compileShader(shader);

            if (!gl.getShaderParameter(
                shader,
                gl.COMPILE_STATUS
            )) {

                console.error(gl.getShaderInfoLog(shader));

                gl.deleteShader(shader);

                return null;
            }

            return shader;
        }

        const vertexShader = createShader(
            gl.VERTEX_SHADER,
            vertexShaderSource
        );

        const fragmentShader = createShader(
            gl.FRAGMENT_SHADER,
            fragmentShaderSource
        );

        if (!vertexShader || !fragmentShader) return;

        const program = gl.createProgram();

        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);

        gl.linkProgram(program);

        if (!gl.getProgramParameter(
            program,
            gl.LINK_STATUS
        )) {

            console.error(gl.getProgramInfoLog(program));

            return;
        }

        gl.useProgram(program);

        // ----------------------------------------
        // FULLSCREEN TRIANGLE
        // ----------------------------------------

        const vertices = new Float32Array([
            -1, -1,
            3, -1,
            -1,  3
        ]);

        const buffer = gl.createBuffer();

        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);

        gl.bufferData(
            gl.ARRAY_BUFFER,
            vertices,
            gl.STATIC_DRAW
        );

        const positionLocation = gl.getAttribLocation(
            program,
            "a_position"
        );

        gl.enableVertexAttribArray(positionLocation);

        gl.vertexAttribPointer(
            positionLocation,
            2,
            gl.FLOAT,
            false,
            0,
            0
        );

        // ----------------------------------------
        // UNIFORMS
        // ----------------------------------------

        const resolutionLocation = gl.getUniformLocation(
            program,
            "u_resolution"
        );

        const particleDataLocation = gl.getUniformLocation(
            program,
            "u_particleData"
        );

        // ----------------------------------------
        // PARTICLE TEXTURE
        // ----------------------------------------

        const particleCount = 90;

        const particleData = new Uint8Array(
            particleCount * 4 * 2
        );

        const particleTexture = gl.createTexture();

        gl.activeTexture(gl.TEXTURE0);

        gl.bindTexture(
            gl.TEXTURE_2D,
            particleTexture
        );

        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            gl.NEAREST
        );

        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MAG_FILTER,
            gl.NEAREST
        );

        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_WRAP_S,
            gl.CLAMP_TO_EDGE
        );

        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_WRAP_T,
            gl.CLAMP_TO_EDGE
        );

        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            particleCount,
            2,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null
        );

        gl.uniform1i(particleDataLocation, 0);

        // ----------------------------------------
        // PARTICLES
        // ----------------------------------------

        let width = 0;
        let height = 0;

        let particles = [];

        function randomColor() {

            const hue = 250 + Math.random() * 25;
            const saturation = 30 + Math.random() * 10;
            const lightness = 10 + Math.random() * 10;

            return {
                h: hue,
                s: saturation,
                l: lightness
            };
        }

        function rotateHue (color, amount) {
            let hsl = rgbToHsl(color[0],color[1],color[2]);
            hsl[0] = (hsl[0] + amount) % 360;
            return hslToRgb(hsl);
        }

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

        function rgbToHsl(r, g, b) {
            r /= 255;
            g /= 255;
            b /= 255;

            const low = Math.min(r,g,b);
            const high = Math.max(r,g,b);
            const diff = high - low;

            let h, s, l = (high + low) / 2;

            if (diff === 0) {
                s = 0;
            } else {
                s = diff / (1 - Math.abs(2 * l - 1));
            }

            if (high === r) {
                h = 60 * (((g-b) / diff) % 6);
            } else if (high === g) {
                h = 60 * (((b-r) / diff) + 2);
            } else {
                h = 60 * (((r-g) / diff) + 4);
            }

            if (h < 0) h += 360;

            return[
                Math.round(h),
                Math.round(s * 100),
                Math.round(l * 100)
            ];
        }

        function createParticles() {

            particles = [];

            for (let i = 0; i < particleCount; i++) {

                particles.push({

                    x: Math.random() * width,

                    y: (Math.random() * height * 3) - height,

                    vx: (Math.random() - 0.5) * 0.5,

                    vy: (Math.random() - 0.5) * 0.5,

                    color: hslToRgb(
                        ...Object.values(randomColor())
                    )
                });
            }
        }

        // ----------------------------------------
        // UPLOAD PARTICLES TO GPU
        // ----------------------------------------

        function encode16(value) {

            const encoded = Math.round(
                Math.max(0, Math.min(1, value)) * 65535
            );

            return [
                encoded >> 8,
                encoded & 255
            ];
        }

        function uploadParticles() {

            for (let i = 0; i < particleCount; i++) {

                const p = particles[i];

                // First texture row: positions
                const positionIndex = i * 4;

                const x = encode16(p.x / width);
                const y = encode16((p.y + height) / (height * 3));

                particleData[positionIndex] = x[0];
                particleData[positionIndex + 1] = x[1];

                particleData[positionIndex + 2] = y[0];
                particleData[positionIndex + 3] = y[1];

                // Second texture row: colors
                const colorIndex = particleCount * 4 + i * 4;

                const rotatedParticleColor = p.color;

                particleData[colorIndex] = rotatedParticleColor[0];
                particleData[colorIndex + 1] = rotatedParticleColor[1];
                particleData[colorIndex + 2] = rotatedParticleColor[2];
                particleData[colorIndex + 3] = 255;
            }

            gl.texSubImage2D(
                gl.TEXTURE_2D,
                0,
                0,
                0,
                particleCount,
                2,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                particleData
            );
        }

        // ----------------------------------------
        // RESIZE
        // ----------------------------------------

        function resize() {

            const dpr = Math.min(
                window.devicePixelRatio || 1,
                2
            );

            width = window.innerWidth;
            height = window.innerHeight;

            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);

            gl.viewport(
                0,
                0,
                canvas.width,
                canvas.height
            );

            createParticles();
        }

        // ----------------------------------------
        // MOVEMENT
        // ----------------------------------------

        const mouse = {
            x: -1000,
            y: -1000
        };

        let scrollVelocity = 0;
        let targetScrollVelocity = 0;

        let lastScrollY = window.scrollY;

        function updateParticles() {

            scrollVelocity +=
                (targetScrollVelocity - scrollVelocity) * 0.15;

            targetScrollVelocity *= 0.95;

            for (const p of particles) {

                p.x += p.vx;
                p.y += p.vy;

                p.y += scrollVelocity * 0.15;

                if (p.x < 0 || p.x > width) {
                    p.vx *= -1;
                }

                if (p.y < -height) {
                    p.y = height * 2;
                }

                if (p.y > height * 2) {
                    p.y = -height;
                }
            }
        }

        // ----------------------------------------
        // INPUT
        // ----------------------------------------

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

        // ----------------------------------------
        // ANIMATION
        // ----------------------------------------

        let animationId;

        function animate() {

            updateParticles();

            uploadParticles();

            gl.uniform2f(
                resolutionLocation,
                canvas.width,
                canvas.height
            );

            gl.drawArrays(
                gl.TRIANGLES,
                0,
                3
            );

            animationId = requestAnimationFrame(animate);
        }

        // ----------------------------------------
        // START
        // ----------------------------------------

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
            window.removeEventListener("scroll", onScroll);
        };
    }

    disconnectedCallback() {

        this.cleanup?.();

        this.initialized = false;
    }
}

if (!customElements.get("voronoi-gl")) {
    customElements.define("voronoi-gl", VoronoiGl);
}
