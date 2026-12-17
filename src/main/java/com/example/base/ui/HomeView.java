package com.example.base.ui;

import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.icon.Icon;
import com.vaadin.flow.component.icon.VaadinIcon;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.FlexComponent;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.Route;
import com.vaadin.flow.component.html.Input;
import com.vaadin.flow.component.html.Span;
import com.vaadin.flow.data.value.ValueChangeMode;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Route("home")
public class HomeView extends VerticalLayout {

    VerticalLayout swatchList = new VerticalLayout();
    ColorPicker colorPicker = new ColorPicker();

    public HomeView() {


        getStyle()
                .set("position", "relative")
                .set("isolation", "isolate")
                .set("min-height", "100vh")
                .set("background", "#101522");


        //var background = new MathBackground();
        var background = new BackgroundVoronoi();
        var content = new VerticalLayout();

        content.getStyle()
                .set("position", "relative")
                .set("z-index", "1");

        var title = new H1("Math Toolkit");

        title.getStyle()
                .set("font-size", "100px")
                .set("color", "#aaaaaa")
                .set("font-family", "'Georgia', serif");

        content.add(title);
        content.setAlignSelf(Alignment.CENTER, title);

        HorizontalLayout mandelbrot = new HorizontalLayout();

        Mandelbrot fractal = new Mandelbrot();
        fractal.setCenter(-0.5, 0.0);
        fractal.setZoom(-1.0);
        fractal.setIterations(3000);
        fractal.setSize(1200,800);

        PaletteEditor paletteEditor = new PaletteEditor(
                List.of(
                        "#F9DBBD",
                        "#FCA17D",
                        "#DA627D",
                        "#9A348E",
                        "#0D0628"
                ),
                colors -> {
                    fractal.setColorScheme(
                            colors.toArray(new String[0])
                    );
                }
        );

        colorPicker.addColorChangeListener(event -> {
            String selectedColor = event.getColor();

        });

        HorizontalLayout editor = new HorizontalLayout(fractal, paletteEditor);

        content.add(editor);

        add(new Div("Scroll test"));
        setHeight("2000px");

        add(background, content);
    }

}
