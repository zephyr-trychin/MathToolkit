import Decimal from 'decimal.js';


class MandelbrotGl extends HTMLElement {


    settings = {
        zoom: -1.0,
        iterations: 2000,
        centerX: Decimal("-0.5"),
        centerY: Decimal("0.0"),
        referenceX: Decimal("0.0"),
        referenceY: Decimal("0.0"),
        colorScheme: ['ffffff','000000','ff88ff']
    };


    set zoom(value) {
        this.settings.zoom = Number(value);
    }


    set iterations(value) {
        this.settings.iterations = Number(value);
    }


    set centerX(value) {
        this.settings.centerX = Decimal(value);
    }


    set centerY(value) {
        this.settings.centerY = Decimal(value);
    }


    set referenceX(value) {
        this.settings.referenceX = Decimal(value);
        if (this.initialized) {

        }
    }


    set referenceY(value) {
        this.settings.referenceY = Decimal(value);
    }


    set colorScheme(value) {
        this.settings.colorScheme = value;
    }


    connectedCallback() {
        if (this.initialized) return;
        this.initialized = true;


        const shadow = this.shadowRoot ||
            this.attachShadow({mode: "open"});


        const canvas = document.createElement("canvas");


        const style = document.createElement("style");


        style.textContent = `
           :host {
               position: relative;
               display: block;
               width: 400px;
               height: 300px;
             
               overflow: hidden;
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
           precision highp int;
          
           // Uniforms
           uniform float u_time;
           uniform vec2 u_resolution;
           uniform vec2 u_centerX;
           uniform vec2 u_centerY;
           uniform vec2 u_referenceX;
           uniform vec2 u_referenceY;
           uniform vec2 u_pixelScale;
           uniform int u_iterations;
           uniform sampler2D u_referenceOrbit;
           uniform sampler2D u_colorScheme;
          
           // Output
           out vec4 fragColor;
          
           #define MAX_ITERATIONS 8000
          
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
          
           vec2 dsSub(vec2 a, vec2 b) {
               return dsAdd(a, -b);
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
          
               result.real = dsSub(
                   dsMul(a.real, b.real),
                   dsMul(a.imag, b.imag)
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
              
               int numColors = textureSize(u_colorScheme, 0).x;
              
               float temp = mod(iteration, iterationsPerColor * float(numColors)) / iterationsPerColor;
               int index1 = int(floor(temp));
               int index2 = (index1 + 1) % numColors;
              
               vec3 color1 = texelFetch(
                   u_colorScheme,
                   ivec2(index1, 0),
                   0
               ).rgb;
              
               vec3 color2 = texelFetch(
                   u_colorScheme,
                   ivec2(index2, 0),
                   0
               ).rgb;
              
               return OKLABtoSRGB(
                   mix(
                       sRGBtoOKLAB(color1),
                       sRGBtoOKLAB(color2),
                       fract(temp)
                   )
               );
              
           }


           void main() {
          
               float escapeIteration = -1.0;
              
               DSComplex deltaZ;
               deltaZ.real = vec2(0.0);
               deltaZ.imag = vec2(0.0);


               vec2 centeredPixel =
                   (gl_FragCoord.xy - 0.5 * u_resolution);
              
               vec2 pixelX = dsMul(
                   vec2(centeredPixel.x, 0.0),
                   u_pixelScale
               );
              
               vec2 pixelY = dsMul(
                   vec2(centeredPixel.y, 0.0),
                   u_pixelScale
               );
              
               DSComplex deltaC;
              
               deltaC.real = dsAdd(
                   dsSub(u_centerX, u_referenceX),
                   pixelX
               );
              
               deltaC.imag = dsAdd(
                   dsSub(u_centerY, u_referenceY),
                   pixelY
               );


               for (int i = 0; i < MAX_ITERATIONS; i++) {
              
                   if (i >= u_iterations) break;
                  
                   vec4 orbitData;
              
                   orbitData = texelFetch(
                       u_referenceOrbit,
                       ivec2(i, 0),
                       0
                   );
                  
                   DSComplex referenceZ;
                  
                   referenceZ.real = orbitData.rg;
                   referenceZ.imag = orbitData.ba;
                  
                   orbitData = texelFetch(
                       u_referenceOrbit,
                       ivec2(i + 1, 0),
                       0
                   );
                  
                   DSComplex referenceZNext;
                  
                   referenceZNext.real = orbitData.rg;
                   referenceZNext.imag = orbitData.ba;
                  
                   DSComplex twoRefDelta = dsComplexMul(referenceZ, deltaZ);


                   // x2
                   twoRefDelta.real = dsAdd(
                       twoRefDelta.real,
                       twoRefDelta.real
                   );
                  
                   twoRefDelta.imag = dsAdd(
                       twoRefDelta.imag,
                       twoRefDelta.imag
                   );
                  
                   //dz^2
                   DSComplex deltaSquared = dsComplexMul(deltaZ, deltaZ);
                  
                   // final dz
                   deltaZ = dsComplexAdd(
                       dsComplexAdd(twoRefDelta, deltaSquared),
                       deltaC
                   );
                  
                   DSComplex actualZ = dsComplexAdd(referenceZNext, deltaZ);
                  
                   iterationsUsed = i + 1;
                  
                   vec2 actual = vec2(
                       actualZ.real.x + actualZ.real.y,
                       actualZ.imag.x + actualZ.imag.y
                   );
                  
                   if (dot(actual, actual) > 25.0) {
                       escapeIteration =
                           float(i) + 1.0
                           - log2(log2(length(actual)));
                  
                       break;
                   }
                  
               }
              
               vec3 mandelColor = vec3(0.0,0.0,0.0);
              
               if ( escapeIteration != -1.0) {
              
                   escapeIteration += u_time;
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
            -1, 3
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


        const pixelScaleLocation = gl.getUniformLocation(
            program,
            "u_pixelScale"
        );


        const centerXLocation = gl.getUniformLocation(
            program,
            "u_centerX"
        );


        const centerYLocation = gl.getUniformLocation(
            program,
            "u_centerY"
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


        const colorSchemeLocation = gl.getUniformLocation(
            program,
            "u_colorScheme"
        );


        const referenceXLocation = gl.getUniformLocation(
            program,
            "u_referenceX"
        );


        const referenceYLocation = gl.getUniformLocation(
            program,
            "u_referenceY"
        );


        // ----------------------------------------
        // TEXTURES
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
            gl.RGBA32F,
            this.settings.iterations + 1,
            1,
            0,
            gl.RGBA,
            gl.FLOAT,
            null
        );


        gl.uniform1i(referenceOrbitLocation, 0);


        const colorScheme = gl.createTexture();


        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, colorScheme);


        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);


        gl.uniform1i(colorSchemeLocation, 1);


        updateColorScheme(this.settings.colorScheme);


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


            const low = Math.min(r, g, b);
            const high = Math.max(r, g, b);
            const diff = high - low;


            let h, s, l = (high + low) / 2;


            if (diff === 0) {
                s = 0;
            } else {
                s = diff / (1 - Math.abs(2 * l - 1));
            }


            if (high === r) {
                h = 60 * (((g - b) / diff) % 6);
            } else if (high === g) {
                h = 60 * (((b - r) / diff) + 2);
            } else {
                h = 60 * (((r - g) / diff) + 4);
            }


            if (h < 0) h += 360;


            return [
                Math.round(h),
                Math.round(s * 100),
                Math.round(l * 100)
            ];
        }


        function splitDouble(value) {


            value = new Decimal(value.toString());


            //high
            const high = Math.fround(value.toNumber());


            //error
            const low = Math.fround(
                value.minus(new Decimal(high.toString())).toNumber()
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
            let uvX = new Decimal((mouseX - rect.width / 2) / rect.height);
            let uvY = new Decimal((rect.height / 2 - mouseY) / rect.height);


            // Calculate the complex coordinate under the cursor
            let oldScale = new Decimal('2');
            oldScale = oldScale.pow(this.settings.zoom);


            const pointX = uvX.div(oldScale).plus(this.settings.centerX);
            const pointY = uvY.div(oldScale).plus(this.settings.centerY);


            this.settings.referenceX = pointX;
            this.settings.referenceY = pointY;


            calcReferenceOrbit(
                this.settings.referenceX,
                this.settings.referenceY,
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


            const rect = this.getBoundingClientRect();


            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;


            const uvX = new Decimal(mouseX - rect.width / 2)
                .div(rect.height);


            const uvY = new Decimal(rect.height / 2 - mouseY)
                .div(rect.height);


            const oldScale = new Decimal(2)
                .pow(-this.settings.zoom);


            const pointX = this.settings.centerX.plus(
                uvX.times(oldScale)
            );


            const pointY = this.settings.centerY.plus(
                uvY.times(oldScale)
            );


            this.settings.zoom += e.deltaY * -0.005;


            const newScale = new Decimal(2)
                .pow(-this.settings.zoom);


            this.settings.centerX = pointX.minus(
                uvX.times(newScale)
            );


            this.settings.centerY = pointY.minus(
                uvY.times(newScale)
            );
        };


        // ----------------------------------------
        // ANIMATION
        // ----------------------------------------


        function hexToRgb(hex) {
            let bigint = parseInt(hex.replace("#", ""), 16);
            let r = Number((bigint >> 16) & 255) / 256.0;
            let g = Number((bigint >> 8) & 255) / 256.0;
            let b = Number(bigint & 255) / 256.0;


            return [r, g, b];
        }


        function updateColorScheme(hexList) {
            const colorList = [];


            for (const hex of hexList) {
                colorList.push(...hexToRgb(hex));
            }


            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, colorScheme);


            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGB32F,
                hexList.length,
                1,
                0,
                gl.RGB,
                gl.FLOAT,
                new Float32Array(colorList)
            );
        }


        let animationId;
        let lastPalette;


        const animate = () => {


            const iterationsPerSecond = -80.0;


            gl.uniform1f(
                gl.getUniformLocation(program, "u_time"),
                (performance.now() / 1000.0) * iterationsPerSecond
            );


            gl.uniform2f(
                resolutionLocation,
                canvas.width,
                canvas.height
            );


            const pixelScale = new Decimal(2)
                .pow(-this.settings.zoom)
                .div(canvas.height);


            const [scaleHigh, scaleLow] = splitDouble(pixelScale);


            gl.uniform2f(
                pixelScaleLocation,
                scaleHigh,
                scaleLow
            );


            const [centerXHigh, centerXLow] = splitDouble(this.settings.centerX);


            gl.uniform2f(
                centerXLocation,
                centerXHigh,
                centerXLow
            );


            const [centerYHigh, centerYLow] = splitDouble(this.settings.centerY);


            gl.uniform2f(
                centerYLocation,
                centerYHigh,
                centerYLow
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


            if (this.settings.colorScheme !== lastPalette) {
                updateColorScheme(this.settings.colorScheme);
                lastPalette = this.settings.colorScheme;
            }


            animationId = requestAnimationFrame(animate);
        };


        function resizeOrbitTexture(iterations) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, orbitTexture);


            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA32F,
                iterations + 1,
                1,
                0,
                gl.RGBA,
                gl.FLOAT,
                null
            );
        }




        function calcReferenceOrbit(cx, cy, iterations) {


            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, orbitTexture);


            console.log("Reference calculated. (" + cx + " ," + cy + ") at " + iterations + " iterations. Max texture: " + gl.getParameter(gl.MAX_TEXTURE_SIZE));


            const [refXHigh, refXLow] = splitDouble(cx);
            const [refYHigh, refYLow] = splitDouble(cy);


            gl.uniform2f(
                referenceXLocation,
                refXHigh,
                refXLow
            );


            gl.uniform2f(
                referenceYLocation,
                refYHigh,
                refYLow
            );


            resizeOrbitTexture(iterations);


            let orbitValues = new Float32Array(4 * (iterations + 1));


            let zx = new Decimal('0.0');
            let zy = new Decimal('0.0');
            let temp = new Decimal('0.0');


            for (let i = 0; i < iterations + 1; i++) {


                const [zxHigh, zxLow] = splitDouble(zx);
                const [zyHigh, zyLow] = splitDouble(zy);


                orbitValues[4 * i] = zxHigh;
                orbitValues[4 * i + 1] = zxLow;


                orbitValues[4 * i + 2] = zyHigh;
                orbitValues[4 * i + 3] = zyLow;


                temp = zx.times(zx)
                    .minus(zy.times(zy))
                    .plus(cx);


                zy = zx.times(zy).times(2).plus(cy);
                zx = temp;
            }


            gl.texSubImage2D(
                gl.TEXTURE_2D,
                0,
                0,
                0,
                (iterations + 1),
                1,
                gl.RGBA,
                gl.FLOAT,
                orbitValues
            );
        }


        // ----------------------------------------
        // START
        // ----------------------------------------


        window.addEventListener("pointermove", onMouseMove);
        window.addEventListener("blur", onMouseLeave);
        this.addEventListener("wheel", onWheel, {passive: false});
        this.addEventListener("click", onMouseClick);




        calcReferenceOrbit(this.settings.referenceX, this.settings.referenceY, this.settings.iterations);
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
