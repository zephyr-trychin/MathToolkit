package com.example.base.ui;

import com.vaadin.flow.component.dependency.JsModule;
import com.vaadin.flow.component.html.Div;
import com.vaadin.flow.component.Tag;

@Tag("voronoi-gl")
@JsModule("./src/voronoi-gl.js")
public class BackgroundVoronoi extends Div {

    public BackgroundVoronoi() {
        setSizeFull();
    }
}