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

    public void setIterations(int iterations) {
        getElement().setProperty("iterations", iterations);
    }

    public void setCenter(double x, double y) {
        getElement().setProperty("centerX", x);
        getElement().setProperty("centerY", y);
    }
}
