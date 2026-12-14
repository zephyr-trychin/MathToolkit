package com.example.base.ui;

import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.FlexComponent;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.Route;
import com.vaadin.flow.component.html.Input;
import com.vaadin.flow.component.html.Span;
import com.vaadin.flow.data.value.ValueChangeMode;

@Route("home")
public class HomeView extends VerticalLayout {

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
        fractal.setCenter(-0.5,0.0);
        fractal.setZoom(-1.0);
        fractal.setIterations(3000);
        fractal.setColorScheme(new String[]{"F9DBBD", "FCA17D","DA627D","9A348E","0D0628"});

        ColorPicker picker = new ColorPicker();

        Span colorDisplay = new Span(picker.getColor());

        picker.addColorChangeListener(event -> {
            String selectedColor = event.getColor();

            colorDisplay.setText(selectedColor);

            System.out.println(selectedColor);
        });

        content.add(picker, colorDisplay);

        content.add(fractal);

        add(new Div("Scroll test"));
        setHeight("2000px");

        add(background, content);
    }
}
