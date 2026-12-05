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
            
            #define MAX_ITERATIONS 8000

            uniform vec2 u_resolution;
            uniform vec2 u_center;
            uniform vec2 u_reference;
            uniform float u_zoom;
            uniform int u_iterations;
            
            uniform sampler2D u_referenceOrbit;  
            
            int iterationsUsed = 0;  
            
            struct DSComplex {
                vec2 real;
                vec2 imag;
            };
            
            vec2 dsAdd(vec2 a, vec2 b) {
                float s = a.x + b.x;
            
                float v = s - a.x;
            
                float e = (a.x - (s - v))
                        + (b.x - v)
                        + a.y + b.y;
            
                float result = s + e;
                float error = e - (result - s);
            
                return vec2(result, error);
            }
            
            vec2 dsMul(vec2 a, vec2 b) {
                const float SPLITTER = 4097.0;
            
                float p = a.x * b.x;
            
                float ca = SPLITTER * a.x;
                float cb = SPLITTER * b.x;
            
                float aHi = ca - (ca - a.x);
                float aLo = a.x - aHi;
            
                float bHi = cb - (cb - b.x);
                float bLo = b.x - bHi;
            
                float error =
                    ((aHi * bHi - p)
                    + aHi * bLo
                    + aLo * bHi)
                    + aLo * bLo;
            
                error += a.x * b.y + a.y * b.x;
            
                float result = p + error;
                float residual = error - (result - p);
            
                return vec2(result, residual);
            }
            
            DSComplex dsComplexAdd(DSComplex a, DSComplex b) {
                DSComplex result;
            
                result.real = dsAdd(a.real, b.real);
                result.imag = dsAdd(a.imag, b.imag);
            
                return result;
            }
            
            DSComplex dsComplexMul(DSComplex a, DSComplex b) {
                DSComplex result;
            
                result.real = dsAdd(
                    dsMul(a.real, b.real),
                    -dsMul(a.imag, b.imag)
                );
            
                result.imag = dsAdd(
                    dsMul(a.real, b.imag),
                    dsMul(a.imag, b.real)
                );
            
                return result;
            }
            
            vec2 complexMultiply(vec2 a, vec2 b) {
                return vec2(
                    a.x * b.x - a.y * b.y,
                    a.y * b.x + a.x * b.y
                );
            }
            
            vec3 sRGBtoOKLAB(vec3 c) {
                // sRGB -> Linear RGB
                vec3 low = c / 12.92;
                vec3 high = pow((c + 0.055) / 1.055, vec3(2.4));
                c = mix(high, low, lessThanEqual(c, vec3(0.04045)));
            
                // Linear RGB -> LMS
                float l = 0.4122214708*c.r + 0.5363325363*c.g + 0.0514459929*c.b;
                float m = 0.2119034982*c.r + 0.6806995451*c.g + 0.1073969566*c.b;
                float s = 0.0883024619*c.r + 0.2817188376*c.g + 0.6299787005*c.b;
            
                // Cube root
                vec3 v = pow(max(vec3(l, m, s), vec3(0.0)), vec3(1.0/3.0));
            
                // LMS -> Oklab
                return vec3(
                    0.2104542553*v.x + 0.7936177850*v.y - 0.0040720468*v.z,
                    1.9779984951*v.x - 2.4285922050*v.y + 0.4505937099*v.z,
                    0.0259040371*v.x + 0.7827717662*v.y - 0.8086757660*v.z
                );
            }
            
            
            vec3 OKLABtoSRGB(vec3 c) {
                // Oklab -> LMS
                float l = c.x + 0.3963377774*c.y + 0.2158037573*c.z;
                float m = c.x - 0.1055613458*c.y - 0.0638541728*c.z;
                float s = c.x - 0.0894841775*c.y - 1.2914855480*c.z;
            
                // Cube
                l = l*l*l;
                m = m*m*m;
                s = s*s*s;
            
                // LMS -> Linear RGB
                vec3 rgb = vec3(
                     4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
                    -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
                    -0.0041960863*l - 0.7034186147*m + 1.7076147010*s
                );
            
                // Linear RGB -> sRGB
                vec3 low = rgb * 12.92;
                vec3 high = 1.055 * pow(max(rgb, vec3(0.0)), vec3(1.0/2.4)) - 0.055;
            
                return mix(high, low, lessThanEqual(rgb, vec3(0.0031308)));
            }
            
            vec3 iterationToPalette (float iteration, float iterationsPerColor) {
                vec3 colors[6] = vec3[](
                    vec3(46, 45, 36) / 256.0,
                    vec3(211, 198, 180) / 256.0,
                    vec3(74, 82, 54) / 256.0,
                    vec3(181, 137, 84) / 256.0,
                    vec3(133, 70, 39) / 256.0,
                    vec3(240, 225, 205) / 256.0
                );
                
                float temp = mod(iteration, iterationsPerColor * float(colors.length())) / iterationsPerColor; 
                int color1 = int(floor(temp));
                int color2 = (color1 + 1) % colors.length();
                
                return OKLABtoSRGB(
                    mix(
                        sRGBtoOKLAB(colors[color1]),
                        sRGBtoOKLAB(colors[color2]),
                        fract(temp)
                    )
                );
                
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
               
                    mandelColor = iterationToPalette(escapeIteration,100.0);
                }
                
                float t = log(1.0 + float(iterationsUsed)) / log(1.0 + float(u_iterations));
                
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

        function splitDouble(value) {
            const high = Number(value);
            const low = Number(
                value.minus(new Decimal(high.toString()))
            );

            return [high, low];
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

        const onMouseClick = (e) => {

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

            calcReferenceOrbit(
                pointX,
                pointY,
                this.settings.iterations
            );
        }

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
            //calcReferenceOrbit(this.settings.centerX, this.settings.centerY, this.settings.iterations);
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
        this.addEventListener("click", onMouseClick);


        calcReferenceOrbit(0,0, this.settings.iterations);
        animate();

        this.cleanup = () => {

            cancelAnimationFrame(animationId);

            window.removeEventListener("pointermove", onMouseMove);
            window.removeEventListener("blur", onMouseLeave);
            this.removeEventListener("wheel", onWheel);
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

