import Decimal from 'decimal.js';

class MandelbrotGl extends HTMLElement {

    settings = {
        zoom: -1.0,
        iterations: 2000,
        centerX: -0.5,
        centerY: 0.0
    };

    set zoom(value) {
        this.settings.zoom = Number(value);
    }

    set iterations(value) {
        this.settings.iterations = Number(value);
    }

    set centerX(value) {
        this.settings.centerX = Number(value);
    }

    set centerY(value) {
        this.settings.centerY = Number(value);
    }

    connectedCallback() {
        if (this.initialized) return;
        this.initialized = true;

        const shadow = this.shadowRoot ||
            this.attachShadow({ mode: "open" });

        const canvas = document.createElement("canvas");

        const style = document.createElement("style");

        style.textContent = `
            :host {
                position: relative;
                display: block;
                width: 400px;
                height: 300px;
            }

            canvas {
                width: 100%;
                height: 100%;
                display: block;
            }
        `;

        shadow.replaceChildren(style, canvas);

        const gl = canvas.getContext("webgl2", {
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

        const vertexShaderSource = `#version 300 es
            
            in vec2 a_position;

            void main() {
                gl_Position = vec4(a_position, 0.0, 1.0);
            }
        `;

        const fragmentShaderSource = `#version 300 es
 
            precision highp float;
            
            out vec4 fragColor; 
            
            #define MAX_ITERATIONS 3000

            uniform vec2 u_resolution;
            uniform vec2 u_center;
            uniform vec2 u_reference;
            uniform float u_zoom;
            uniform int u_iterations;
            
            uniform sampler2D u_referenceOrbit;  
            
            int iterationsUsed = 0;  
            
            vec2 complexMultiply(vec2 a, vec2 b) {
                return vec2(
                    a.x * b.x - a.y * b.y,
                    a.y * b.x + a.x * b.y
                );
            }
            
            vec3 hslToRgb(vec3 hsl) {
                float h = hsl.x;
                float s = hsl.y;
                float l = hsl.z;
            
                float c = (1.0 - abs(2.0 * l - 1.0)) * s;
                float x = c * (1.0 - abs(mod(h * 6.0, 2.0) - 1.0));
                float m = l - c / 2.0;
            
                vec3 rgb;
            
                if (h < 1.0 / 6.0)
                    rgb = vec3(c, x, 0.0);
                else if (h < 2.0 / 6.0)
                    rgb = vec3(x, c, 0.0);
                else if (h < 3.0 / 6.0)
                    rgb = vec3(0.0, c, x);
                else if (h < 4.0 / 6.0)
                    rgb = vec3(0.0, x, c);
                else if (h < 5.0 / 6.0)
                    rgb = vec3(x, 0.0, c);
                else
                    rgb = vec3(c, 0.0, x);
            
                return rgb + vec3(m);
            }

            void main() {
            
                float escapeIteration = -1.0;
                
                vec2 deltaZ = vec2(0,0);
                float scale = exp2(u_zoom);

                vec2 pixelOffset = (
                    gl_FragCoord.xy - 0.5 * u_resolution
                ) / (u_resolution.y * scale);
                
                vec2 deltaC = u_center - u_reference + pixelOffset;

                for (int i = 0; i < MAX_ITERATIONS; i++) {
                
                    if (i >= u_iterations) break;
                
                    vec2 referenceZ = texelFetch(
                        u_referenceOrbit,
                        ivec2(i, 0),
                        0
                    ).rg;
                    
                    deltaZ = 2.0 * complexMultiply(referenceZ, deltaZ)
                           + complexMultiply(deltaZ, deltaZ)
                           + deltaC;
                    
                    vec2 referenceZNext = texelFetch(
                        u_referenceOrbit,
                        ivec2(i + 1, 0),
                        0
                    ).rg;
                    
                    vec2 actualZ = referenceZNext + deltaZ;
                    
                    iterationsUsed = i + 1;
                    
                    if(dot(actualZ, actualZ) > 25.0) {
                        escapeIteration = float(i) + 1.0 - log2( log2( length(actualZ)));
                        break;
                      
                    }
                    
                }
                
                vec3 mandelColor = vec3(0.0,0.0,0.0);
                
                if ( escapeIteration != -1.0) { 
               
                    mandelColor = hslToRgb(escapeIteration,1.0,0.5);
                }
                
                float t = log(1.0 + float(iterationsUsed))
                        / log(1.0 + float(u_iterations));
                
                fragColor = vec4(mandelColor, 1.0);
                               
                return;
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

        const centerLocation = gl.getUniformLocation(
            program,
            "u_center"
        );

        const zoomLocation = gl.getUniformLocation(
            program,
            "u_zoom"
        );

        const iterationsLocation = gl.getUniformLocation(
            program,
            "u_iterations"
        );

        const referenceOrbitLocation = gl.getUniformLocation(
            program,
            "u_referenceOrbit"
        );

        const referencePosLocation = gl.getUniformLocation(
            program,
            "u_reference"
        );

        // ----------------------------------------
        // REFERENCE ORBIT TEXTURE
        // ----------------------------------------

        const orbitTexture = gl.createTexture();

        gl.activeTexture(gl.TEXTURE0);

        gl.bindTexture(
            gl.TEXTURE_2D,
            orbitTexture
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
            gl.RG32F,
            (this.settings.iterations + 1),
            1,
            0,
            gl.RG,
            gl.FLOAT,
            null
        );

        gl.uniform1i(referenceOrbitLocation, 0);

        // ----------------------------------------
        // COLOR
        // ----------------------------------------

        let width = 0;
        let height = 0;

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

        // ----------------------------------------
        // RESIZE
        // ----------------------------------------

        const observer = new ResizeObserver(() => {

            const rect = this.getBoundingClientRect();

            const dpr = Math.min(
                window.devicePixelRatio || 1,
                2
            );

            canvas.width = Math.round(rect.width * dpr);
            canvas.height = Math.round(rect.height * dpr);

            gl.viewport(
                0,
                0,
                canvas.width,
                canvas.height
            );

        });

        observer.observe(this);


        // ----------------------------------------
        // MOVEMENT
        // ----------------------------------------

        const mouse = {
            x: -1000,
            y: -1000
        };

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

        const onWheel = (e) => {

            e.preventDefault();

            // Mouse position relative to the Mandelbrot window
            const rect = this.getBoundingClientRect();

            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            // Convert mouse position to shader coordinates
            const uvX = (mouseX - rect.width / 2) / rect.height;
            const uvY = (rect.height / 2 - mouseY) / rect.height;

            // Calculate the complex coordinate under the cursor
            const oldScale = Math.pow(2, this.settings.zoom);

            const pointX = uvX / oldScale + this.settings.centerX;
            const pointY = uvY / oldScale + this.settings.centerY;

            // Change zoom
            this.settings.zoom += e.deltaY * -0.005;

            // Calculate the new scale
            const newScale = Math.pow(2, this.settings.zoom);

            // Adjust center to keep the cursor over the same point
            this.settings.centerX = pointX - uvX / newScale;
            this.settings.centerY = pointY - uvY / newScale;

            //recalculate reference orbit
            calcReferenceOrbit(this.settings.centerX, this.settings.centerY, this.settings.iterations);
        };

        // ----------------------------------------
        // ANIMATION
        // ----------------------------------------

        let animationId;

        const animate = () => {

            gl.uniform2f(
                resolutionLocation,
                canvas.width,
                canvas.height
            );

            gl.uniform2f(
                centerLocation,
                this.settings.centerX,
                this.settings.centerY
            );

            gl.uniform1f(
                zoomLocation,
                this.settings.zoom
            );

            gl.uniform1i(
                iterationsLocation,
                this.settings.iterations
            );

            gl.drawArrays(
                gl.TRIANGLES,
                0,
                3
            );

            animationId = requestAnimationFrame(animate);
        };

        function resizeOrbitTexture(iterations) {
            gl.bindTexture(gl.TEXTURE_2D,orbitTexture);

            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RG32F,
                iterations +1,
                1,
                0,
                gl.RG,
                gl.FLOAT,
                null
            );
        }


        function calcReferenceOrbit(cxf, cyf, iterations) {

            console.log("Reference calculated. (" + cxf + " ," + cyf + ") at " + iterations + " iterations. Max texture: " + gl.getParameter(gl.MAX_TEXTURE_SIZE));

            gl.uniform2f(
                referencePosLocation,
                cxf,
                cyf
            );

            resizeOrbitTexture(iterations);

            let orbitValues = new Float32Array(2 * (iterations + 1));

            let zx = new Decimal('0.0');
            let zy = new Decimal('0.0');
            let cx = new Decimal(cxf.toString());
            let cy = new Decimal(cyf.toString());
            let temp = new Decimal('0.0');

            for (let i = 0; i < iterations + 1; i++) {

                orbitValues[2 * i] = Math.fround(zx.toNumber());
                orbitValues[2 * i + 1] = Math.fround(zy.toNumber());

                temp = zx.times(zx).minus(zy.times(zy)).plus(cx);
                zy = zx.times(zy).times('2.0').plus(cy);
                zx = temp;
            }

            gl.texSubImage2D(
                gl.TEXTURE_2D,
                0,
                0,
                0,
                (iterations + 1),
                1,
                gl.RG,
                gl.FLOAT,
                orbitValues
            );
        }

        // ----------------------------------------
        // START
        // ----------------------------------------

        window.addEventListener("pointermove", onMouseMove);
        window.addEventListener("blur", onMouseLeave);
        this.addEventListener("wheel", onWheel, { passive: false });


        calcReferenceOrbit(0,0, this.settings.iterations);
        animate();

        this.cleanup = () => {

            cancelAnimationFrame(animationId);

            window.removeEventListener("pointermove", onMouseMove);
            window.removeEventListener("blur", onMouseLeave);
            window.removeEventListener("wheel", onWheel);
            observer.disconnect();
        };
    }

    disconnectedCallback() {

        this.cleanup?.();

        this.initialized = false;
    }
}

if (!customElements.get("mandelbrot-gl")) {
    customElements.define("mandelbrot-gl", MandelbrotGl);
}
