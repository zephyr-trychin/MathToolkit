
package com.example.base.ui;

import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.html.Div;
import com.vaadin.flow.component.icon.Icon;
import com.vaadin.flow.component.icon.VaadinIcon;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.orderedlayout.FlexComponent;
import org.jetbrains.kotlin.it.unimi.dsi.fastutil.ints.H;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.function.Consumer;

public class PaletteEditor extends VerticalLayout {

    private List<String> colors = new ArrayList<>();
    private VerticalLayout swatchList = new VerticalLayout();
    private ColorPicker colorPicker = new ColorPicker();
    private Consumer<List<String>> onChange;
    private Button addColorButton = new Button(VaadinIcon.PLUS.create());

    public PaletteEditor(List<String> initialColors, Consumer<List<String>> onChange) {

        this.onChange = onChange;

        colors.addAll(initialColors);

        setPadding(true);
        setSpacing(true);
        swatchList.setPadding(false);
        swatchList.setSpacing(true);

        addColorButton.addClickListener(event -> {
            String selectedColor = colorPicker.getColor();

            if (selectedColor != null && !selectedColor.isBlank()) {
                colors.add(selectedColor);
                refreshSwatches();
            }
        });

        HorizontalLayout pickerAndButton = new HorizontalLayout();

        pickerAndButton.add(colorPicker, addColorButton);

        add(pickerAndButton, swatchList);

        refreshSwatches();
    }

    private void refreshSwatches() {

        swatchList.removeAll();

        for (int i = 0; i < colors.size(); i++) {

            final int index = i;
            String color = colors.get(i);

            Div swatch = new Div();

            swatch.setWidth("32px");
            swatch.setHeight("32px");
            swatch.getStyle()
                    .set("background-color", color)
                    .set("border-radius", "6px")
                    .set("border", "1px solid #888")
                    .set("cursor", "pointer");

            Button up = new Button(
                    new Icon(VaadinIcon.ARROW_UP)
            );

            up.setEnabled(i > 0);
            up.addClickListener(e -> moveColor(index, -1));

            Button down = new Button(
                    new Icon(VaadinIcon.ARROW_DOWN)
            );

            down.setEnabled(i < colors.size() - 1);
            down.addClickListener(e -> moveColor(index, 1));

            Button remove = new Button(
                    new Icon(VaadinIcon.TRASH)
            );

            remove.addClickListener(e -> {
                colors.remove(index);
                refreshSwatches();
            });

            HorizontalLayout row = new HorizontalLayout(
                    swatch, up, down, remove
            );

            row.setAlignItems(
                    FlexComponent.Alignment.CENTER
            );

            row.setSpacing(true);

            swatchList.add(row);
        }

        notifyChange();
    }

    private void moveColor(int index, int direction) {

        int newIndex = index + direction;

        if (newIndex < 0 || newIndex >= colors.size()) {
            return;
        }

        Collections.swap(colors, index, newIndex);

        refreshSwatches();
    }

    private void notifyChange() {
        if (onChange != null) {
            onChange.accept(new ArrayList<>(colors));
        }
    }

    public List<String> getColors() {
        return new ArrayList<>(colors);
    }

    public void setColors(List<String> newColors) {
        colors.clear();
        colors.addAll(newColors);
        refreshSwatches();
    }
}
