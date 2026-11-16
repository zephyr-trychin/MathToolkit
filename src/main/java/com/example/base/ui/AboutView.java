package com.example.base.ui;

import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.datepicker.DatePicker;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.Menu;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;
import com.vaadin.flow.router.RouterLink;
import io.swagger.v3.oas.models.links.Link;

@Route(value = "about")
@PageTitle("About Math Toolkit")
@Menu(order = 1, icon = "icons/clipboard-check.svg", title = "About")
class AboutView extends VerticalLayout {

    AboutView() {
        H1 title = new H1("About Math Toolkit");
    }
}
