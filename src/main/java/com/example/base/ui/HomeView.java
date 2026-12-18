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
import com.vaadin.flow.component.tabs.TabSheet;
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


        Mandelbrot fractal = new Mandelbrot();
        fractal.setCenter("-0.5", "0.0");
        fractal.setZoom(-1.0);
        fractal.setIterations(3000);
        fractal.setSize(800, 800);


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


        TextField iterationInput = new TextField();
        iterationInput.setLabel("Iterations: (max 16000)");
        iterationInput.setPlaceholder("8000");
        iterationInput.setAllowedCharPattern("[0-9]");
        iterationInput.addValueChangeListener(event -> {
            fractal.setIterations(Integer.parseInt(event.getValue()));
        });


        List<String> locationList = List.of(
                "-0.5", "0", "-1", "Home",
                "-0.761574", "-0.0847596", "9.5", "Spirals",
                "-1.7397156556930304", "-9.157504622931403e-8", "28", "Wormhole"
        );


        VerticalLayout locationButtonList = new VerticalLayout();


        for (int i = 0; i < locationList.size() / 4; i++) {


            final String locationLabel = locationList.get(i * 4 + 3);
            final String locationX = locationList.get(i * 4);
            final String locationY = locationList.get(i * 4 + 1);
            final double locationZoom = Double.parseDouble(locationList.get(i * 4 + 2));


            Button locationButton = new Button(locationLabel);
            locationButton.addClickListener(event -> {
                fractal.setCenter(locationX, locationY);
                fractal.setZoom(locationZoom);
            });


            locationButtonList.add(locationButton);
        }

        VerticalLayout locationTab = new VerticalLayout();

        TabSheet editor = new TabSheet();
        editor.add("Settings", iterationInput);
        editor.add("Colors", paletteEditor);
        editor.add("Locations", locationButtonList);

        HorizontalLayout mandelbrotEditor = new HorizontalLayout(fractal, editor);

        content.add(mandelbrotEditor);


        add(new Div("Scroll test"));
        setHeight("2000px");


        add(background, content);
    }


}
