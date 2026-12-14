package com.example.base.ui;

import com.vaadin.flow.component.Component;
import com.vaadin.flow.component.ComponentEvent;
import com.vaadin.flow.component.ComponentEventListener;
import com.vaadin.flow.component.DomEvent;
import com.vaadin.flow.component.EventData;
import com.vaadin.flow.component.Synchronize;
import com.vaadin.flow.component.Tag;
import com.vaadin.flow.component.dependency.JsModule;
import com.vaadin.flow.component.dependency.NpmPackage;
import com.vaadin.flow.shared.Registration;

@Tag("hex-color-picker")
@NpmPackage(value = "vanilla-colorful", version = "0.7.2")
@JsModule("vanilla-colorful/hex-color-picker.js")
public class ColorPicker extends Component {

    public ColorPicker() {
        setColor("#ff0000");

        getStyle()
                .set("width", "250px")
                .set("height", "220px");
    }

    @Synchronize("color-changed")
    public String getColor() {
        return getElement().getProperty("color", "#ff0000");
    }

    public void setColor(String hex) {
        getElement().setProperty("color", hex);
    }

    public Registration addColorChangeListener(
            ComponentEventListener<ColorChangeEvent> listener) {
        return addListener(ColorChangeEvent.class, listener);
    }

    @DomEvent("color-changed")
    public static class ColorChangeEvent
            extends ComponentEvent<ColorPicker> {

        private final String color;

        public ColorChangeEvent(
                ColorPicker source,
                boolean fromClient,
                @EventData("event.detail.value") String color) {

            super(source, fromClient);
            this.color = color;
        }

        public String getColor() {
            return color;
        }
    }
}