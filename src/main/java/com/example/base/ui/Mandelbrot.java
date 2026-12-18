package com.example.base.ui;


import com.vaadin.flow.component.Component;
import com.vaadin.flow.component.Tag;
import com.vaadin.flow.component.dependency.JsModule;


@Tag("mandelbrot-gl")
@JsModule("./src/mandelbrot-gl.js")
public class Mandelbrot extends Component {


    public Mandelbrot() {
        getElement().getStyle()
                .set("display", "block")
                .set("width", "800px")
                .set("height", "800px")
                .set("border-radius", "12px");
    }


    public void setZoom(double zoom) {
        getElement().setProperty("zoom", zoom);
    }


    public void setColorScheme(String[] colors) {
        getElement().executeJs(
                "this.colorScheme = $0",
                (Object) colors
        );
    }


    public void setReferenceLoc(String refX, String refY) {

    }


    public void setIterations(int iterations) {
        getElement().setProperty("iterations", iterations);
    }


    public void setCenter(String x, String y) {
        getElement().setProperty("centerX", x);
        getElement().setProperty("centerY", y);
    }


    public void setSize(int w, int h) {


        String wStr, hStr;


        if (w == -1) {
            wStr = "100%";
        } else {
            wStr = w + "px";
        }


        if (h == -1) {
            hStr = "100%";
        } else {
            hStr = h + "px";
        }


        getElement().getStyle()
                .set("width", wStr)
                .set("height", hStr);
    }
}
