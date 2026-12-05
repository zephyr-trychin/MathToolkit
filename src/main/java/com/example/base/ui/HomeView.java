package com.example.base.ui;

import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.FlexComponent;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.Route;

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

        Image image = new Image("src/main/resources/META-INF/resources/images/Mandel_zoom_00_mandelbrot_set.jpg", "Alt text");
        image.setWidth("100px");
        image.setHeight("100px");

        Span label = new Span("Click Me");

        // 2. Put them in a layout box
        VerticalLayout card = new VerticalLayout(image, label);
        card.setAlignItems(FlexComponent.Alignment.CENTER);
        card.setWidth("300px");
        card.setPadding(true);
        card.setSpacing(true);

        // 3. Style the border and pointer cursor
        card.getStyle()
                .set("border", "10px solid var(--lumo-contrast-20pct)")
                .set("border-radius", "10")
                .set("cursor", "pointer")
                .set("background-color", "#ffffff");

        // 4. Add the click action
        card.addClickListener(event -> {
            UI.getCurrent().navigate("algebraic-geometry");
        });

        content.add(card);

        Mandelbrot fractal = new Mandelbrot();
        fractal.setCenter(-0.5,0.0);
        fractal.setZoom(-1.0);
        fractal.setIterations(16000);

        content.add(fractal);

        add(new Div("Scroll test"));
        setHeight("2000px");

        add(background, content);
    }
}
