package com.example.base.ui;

import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.html.H1;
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


        var background = new MathBackground();
        var content = new VerticalLayout();

        content.getStyle()
                .set("position", "relative")
                .set("z-index", "1");

        content.add(new TextField("Name"));

        add(background, content);
    }
}
