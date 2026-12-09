import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CommonLayoutPagesComponent } from './common-layout-pages.component';
import { CommonLayoutPagesRoutingModule } from './common-layout-pages-routing.module';
import { LandingComponent } from './landing/landing.component';
import { HeaderComponent } from './template/header/header.component';
import { FooterComponent } from './template/footer/footer.component';
import { SidebarComponent } from './template/sidebar/sidebar.component';
import { SharedModule } from '../shared/shared.module';
import { FormsModule } from '@angular/forms';
import { FullCalendarModule } from '@fullcalendar/angular';
import { ProvincePipe } from '../shared/pipes/province.pipe';

@NgModule({
  declarations: [
    CommonLayoutPagesComponent,
    LandingComponent,
    HeaderComponent,
    FooterComponent,
    SidebarComponent
  ],
  imports: [
    CommonModule,
    CommonLayoutPagesRoutingModule,
    SharedModule,
    FormsModule,
    FullCalendarModule,
    ProvincePipe
]
})
export class CommonLayoutPagesModule { }
